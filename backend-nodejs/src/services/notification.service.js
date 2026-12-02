const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const {
  NOTIFICATION_CHANNELS,
  OBLIGATION_TYPES,
  ROLES,
} = require('../config/constants');
const notificationRepo = require('../repositories/notification.repo');
const referenceRepo = require('../repositories/reference.repo');
const userRepo = require('../repositories/user.repo');
const smsAdapter = require('../adapters/sms.adapter');
const emailAdapter = require('../adapters/email.adapter');
const telegramAdapter = require('../adapters/telegram.adapter');
const { interpolateTemplate, PAYMENT_TYPE_LABELS } = require('../utils/templates');
const { getCurrentBillingPeriod } = require('../utils/ethiopianCalendar');
const { AppError } = require('../utils/errors');
const logger = require('../utils/logger');

function buildMemberTemplateVariables(member, settingsMap, extra = {}) {
  const shareUnitPrice = Number(settingsMap.share_unit_price_etb || 500);
  const minInitialShares = Number(settingsMap.min_initial_shares || 10);
  const subscribedShares = Number(member.subscribed_share_count || minInitialShares);
  const initialDueEtb = subscribedShares * shareUnitPrice;
  const monthlyDueEtb = Number(member.monthly_saving_commitment_etb || settingsMap.default_monthly_saving_etb || 1000);

  const obligationType = extra.obligationType || OBLIGATION_TYPES.GENERAL_NOTICE;
  const defaultPaymentType =
    obligationType === OBLIGATION_TYPES.UNPAID_INITIAL_SHARE
      ? PAYMENT_TYPE_LABELS.INITIAL_SHARE
      : PAYMENT_TYPE_LABELS.MONTHLY_SAVING;

  const defaultAmountDue =
    obligationType === OBLIGATION_TYPES.UNPAID_INITIAL_SHARE ? initialDueEtb : monthlyDueEtb;

  return {
    member_name_am: member.full_name_am,
    member_name_en: member.full_name_en,
    member_code: member.member_code,
    region_name_am: member.region_name_am,
    region_name_en: member.region_name_en,
    payment_type_en: extra.paymentTypeEn || defaultPaymentType.en,
    payment_type_am: extra.paymentTypeAm || defaultPaymentType.am,
    amount_due_etb: Number(extra.amountDueEtb ?? defaultAmountDue).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
    billing_month: extra.billingPeriod || getCurrentBillingPeriod(),
    portal_url: `${env.portalBaseUrl}/signin`,
    tracking_no: extra.trackingNo || '',
    review_note: extra.reviewNote || '',
    custom_note: extra.customNote || '',
  };
}

function renderMessageForLanguage(template, vars, language, customNote = '') {
  const enBody = template
    ? interpolateTemplate(template.body_en, vars)
    : customNote || `Reminder from MUDAY SAVING AND CREDIT COOPERATIVE (${vars.member_code}).`;
  const amBody = template
    ? interpolateTemplate(template.body_am, vars)
    : customNote || `ከሙዳይ ብድር እና ቁጠባ ህ/ስ/ማ የተላከ ማሳወቂያ (${vars.member_code})።`;

  const subjectEn = template ? interpolateTemplate(template.subject_en, vars) : 'MUDAY SAVING AND CREDIT COOPERATIVE';
  const subjectAm = template ? interpolateTemplate(template.subject_am, vars) : 'ሙዳይ ብድር እና ቁጠባ ህ/ስ/ማ';

  if (language === 'am') {
    return { subject: subjectAm, body: amBody };
  }
  if (language === 'en') {
    return { subject: subjectEn, body: enBody };
  }
  return {
    subject: `${subjectAm} | ${subjectEn}`,
    body: `${amBody}\n\n---\n\n${enBody}`,
  };
}

async function dispatchSingleChannel({
  member,
  channel,
  subject,
  body,
  telegramInviteNote,
  batchId,
  obligationType,
  billingPeriod,
  language,
  templateCode,
  triggeredByAdminId,
}) {
  let recipientAddress = member.phone_number;
  let result = { status: 'FAILED', providerMessageId: null, error: 'Unsupported channel' };

  if (channel === NOTIFICATION_CHANNELS.SMS) {
    recipientAddress = member.phone_number;
    const smsText = !member.telegram_chat_id && telegramInviteNote ? `${body}\n${telegramInviteNote}` : body;
    result = await smsAdapter.sendSms({
      to: recipientAddress,
      message: smsText,
      meta: { memberCode: member.member_code, obligationType },
    });
  } else if (channel === NOTIFICATION_CHANNELS.EMAIL) {
    recipientAddress = member.email;
    const emailText = !member.telegram_chat_id && telegramInviteNote ? `${body}\n\n${telegramInviteNote}` : body;
    result = await emailAdapter.sendEmail({
      to: recipientAddress,
      subject,
      text: emailText,
      html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:auto;border:1px solid #e5e2da;border-radius:8px;overflow:hidden;">
        <div style="background:#0F3D2E;color:#fff;padding:16px 24px;">
          <div style="font-size:16px;font-weight:700;">ሙዳይ ብድር እና ቁጠባ ኃላፊነቱ የተወሰነ የህብረት ስራ ማህበር</div>
          <div style="font-size:13px;color:#E8C56E;">MUDAY SAVING AND CREDIT COOPERATIVE</div>
        </div>
        <div style="padding:24px;color:#14231D;line-height:1.65;white-space:pre-line;">${emailText}</div>
      </div>`,
    });
  } else if (channel === NOTIFICATION_CHANNELS.TELEGRAM) {
    recipientAddress = member.telegram_chat_id || member.telegram_username || 'UNLINKED';
    result = await telegramAdapter.sendTelegramMessage({
      chatId: member.telegram_chat_id,
      text: body,
    });
  }

  const logId = await notificationRepo.createNotificationLog({
    batchId,
    userId: member.id,
    regionCategoryId: member.region_category_id,
    obligationType,
    billingPeriod,
    channel,
    recipientAddress,
    languageSent: language,
    templateCode,
    messageBody: body,
    deliveryStatus: result.status,
    providerMessageId: result.providerMessageId,
    providerError: result.error,
    triggeredByAdminId,
  });

  return { logId, channel, status: result.status, error: result.error, mode: result.mode };
}

async function sendMemberNotifications({
  memberIds,
  regionCategoryId = null,
  obligationType,
  billingPeriod = null,
  channels = ['SMS', 'EMAIL', 'TELEGRAM'],
  language = 'bilingual',
  templateCode = null,
  customNote = '',
  triggeredByAdminId = null,
  triggeredByRole = ROLES.FINANCE_ADMIN,
  overrideThrottle = false,
}) {
  if (!Array.isArray(memberIds) || memberIds.length === 0) {
    throw new AppError(
      400,
      'እባክዎ ቢያንስ አንድ አባል ይምረጡ።',
      'Please select at least one target member.',
      'NO_MEMBERS_SELECTED'
    );
  }

  const { map: settingsMap } = await referenceRepo.getAllSettings();
  const throttleHours = Number(settingsMap.reminder_throttle_hours || 24);
  const canOverrideThrottle = overrideThrottle && triggeredByRole === ROLES.SUPER_ADMIN;

  const effectiveTemplateCode =
    templateCode ||
    (obligationType === OBLIGATION_TYPES.UNPAID_INITIAL_SHARE
      ? 'TPL_INITIAL_SHARE_REMINDER'
      : obligationType === OBLIGATION_TYPES.OVERDUE_MONTHLY_SAVING
      ? 'TPL_MONTHLY_SAVING_REMINDER'
      : 'TPL_GENERAL_NOTICE');

  const template = await notificationRepo.getTemplateByCode(effectiveTemplateCode);
  const batchId = uuidv4();
  const telegramInviteNote = `Link Telegram for instant alerts: https://t.me/${env.notifications.telegram.botUsername}`;

  const summary = {
    batchId,
    totalTargetedMembers: memberIds.length,
    dispatchedCount: 0,
    failedCount: 0,
    throttledCount: 0,
    results: [],
  };

  for (const id of memberIds) {
    const member = await userRepo.findById(id);
    if (!member) continue;
    if (regionCategoryId && Number(member.region_category_id) !== Number(regionCategoryId)) {
      continue;
    }

    const vars = buildMemberTemplateVariables(member, settingsMap, {
      obligationType,
      billingPeriod: billingPeriod || getCurrentBillingPeriod(),
      customNote,
    });
    const rendered = renderMessageForLanguage(template, vars, language, customNote);

    const memberRes = {
      memberId: member.id,
      memberCode: member.member_code,
      channels: [],
    };

    for (const channel of channels) {
      if (!canOverrideThrottle && (obligationType === OBLIGATION_TYPES.UNPAID_INITIAL_SHARE || obligationType === OBLIGATION_TYPES.OVERDUE_MONTHLY_SAVING)) {
        const recentlySent = await notificationRepo.hasRecentNotification(
          member.id,
          obligationType,
          throttleHours,
          channel
        );
        if (recentlySent) {
          summary.throttledCount += 1;
          memberRes.channels.push({ channel, status: 'THROTTLED_24H' });
          continue;
        }
      }

      const dispatchRes = await dispatchSingleChannel({
        member,
        channel,
        subject: rendered.subject,
        body: rendered.body,
        telegramInviteNote,
        batchId,
        obligationType,
        billingPeriod: billingPeriod || getCurrentBillingPeriod(),
        language,
        templateCode: template ? template.template_code : null,
        triggeredByAdminId,
      });

      if (dispatchRes.status === 'FAILED') summary.failedCount += 1;
      else summary.dispatchedCount += 1;
      memberRes.channels.push(dispatchRes);
    }

    summary.results.push(memberRes);
  }

  if (triggeredByAdminId) {
    await referenceRepo.writeAuditLog({
      actorUserId: triggeredByAdminId,
      actionType: 'BULK_NOTIFICATION_DISPATCH',
      entityType: 'NOTIFICATION_BATCH',
      entityId: batchId,
      summaryEn: `Dispatched ${summary.dispatchedCount} notifications (${obligationType}) across [${channels.join(', ')}]`,
      summaryAm: `በ [${channels.join(', ')}] ${summary.dispatchedCount} ማሳወቂያዎች (${obligationType}) ተልከዋል`,
      metadata: {
        obligationType,
        channels,
        dispatchedCount: summary.dispatchedCount,
        failedCount: summary.failedCount,
        throttledCount: summary.throttledCount,
      },
    });
  }

  return summary;
}

async function sendTransactionalNotification({
  member,
  obligationType,
  templateCode,
  variables = {},
  channels = ['SMS', 'EMAIL', 'TELEGRAM'],
  triggeredByAdminId = null,
}) {
  const { map: settingsMap } = await referenceRepo.getAllSettings();
  const template = await notificationRepo.getTemplateByCode(templateCode);
  const vars = buildMemberTemplateVariables(member, settingsMap, {
    obligationType,
    ...variables,
  });
  const rendered = renderMessageForLanguage(template, vars, 'bilingual');
  const batchId = uuidv4();
  const results = [];

  for (const channel of channels) {
    if (channel === NOTIFICATION_CHANNELS.TELEGRAM && !member.telegram_chat_id) {
      continue; // Silently skip unlinked Telegram on automatic transactional notices
    }
    const res = await dispatchSingleChannel({
      member,
      channel,
      subject: rendered.subject,
      body: rendered.body,
      telegramInviteNote: null,
      batchId,
      obligationType,
      billingPeriod: variables.billingPeriod || getCurrentBillingPeriod(),
      language: 'bilingual',
      templateCode,
      triggeredByAdminId,
    });
    results.push(res);
  }
  return results;
}

async function logVoiceCall({ memberId, obligationType, billingPeriod, callOutcomeNote, adminUser }) {
  const member = await userRepo.findById(memberId);
  if (!member) {
    throw new AppError(404, 'አባሉ አልተገኘም።', 'Member not found.', 'MEMBER_NOT_FOUND');
  }

  const logId = await notificationRepo.createNotificationLog({
    batchId: null,
    userId: member.id,
    regionCategoryId: member.region_category_id,
    obligationType,
    billingPeriod: billingPeriod || getCurrentBillingPeriod(),
    channel: NOTIFICATION_CHANNELS.VOICE_CALL_LOG,
    recipientAddress: member.phone_number,
    languageSent: member.preferred_language || 'am',
    templateCode: null,
    messageBody: `Voice phone call follow-up by ${adminUser.full_name_en}: ${callOutcomeNote}`,
    deliveryStatus: 'DELIVERED',
    providerMessageId: `CALL-${Date.now()}`,
    callOutcomeNote,
    triggeredByAdminId: adminUser.id,
  });

  await referenceRepo.writeAuditLog({
    actorUserId: adminUser.id,
    actionType: 'VOICE_CALL_LOGGED',
    entityType: 'USER',
    entityId: member.id,
    summaryEn: `Logged voice call to ${member.member_code} (${member.phone_number}): ${callOutcomeNote}`,
    summaryAm: `ለአባል ${member.member_code} (${member.phone_number}) የተደረገ የስልክ ጥሪ ተመዝግቧል`,
  });

  return notificationRepo.findLogById(logId);
}

async function retryFailedLog(logId, adminUser) {
  const log = await notificationRepo.findLogById(logId);
  if (!log) {
    throw new AppError(404, 'የማሳወቂያ መዝገብ አልተገኘም።', 'Notification log not found.', 'LOG_NOT_FOUND');
  }

  let result = { status: 'FAILED', providerMessageId: null, error: 'Unsupported retry channel' };
  if (log.channel === NOTIFICATION_CHANNELS.SMS) {
    result = await smsAdapter.sendSms({ to: log.recipient_address, message: log.message_body });
  } else if (log.channel === NOTIFICATION_CHANNELS.EMAIL) {
    result = await emailAdapter.sendEmail({
      to: log.recipient_address,
      subject: 'MUDAY SAVING AND CREDIT COOPERATIVE - Reminder',
      text: log.message_body,
    });
  } else if (log.channel === NOTIFICATION_CHANNELS.TELEGRAM) {
    const member = await userRepo.findById(log.user_id);
    result = await telegramAdapter.sendTelegramMessage({
      chatId: member?.telegram_chat_id,
      text: log.message_body,
    });
  }

  await referenceRepo.writeAuditLog({
    actorUserId: adminUser.id,
    actionType: 'NOTIFICATION_RETRY',
    entityType: 'NOTIFICATION_LOG',
    entityId: logId,
    summaryEn: `Retried ${log.channel} notification #${logId} -> ${result.status}`,
    summaryAm: `የ${log.channel} ማሳወቂያ #${logId} በድጋሚ ተሞክሯል -> ${result.status}`,
  });

  return notificationRepo.updateLogResult(logId, {
    deliveryStatus: result.status,
    providerMessageId: result.providerMessageId,
    providerError: result.error,
  });
}

async function runScheduledDelinquencyReminders() {
  const { map: settingsMap } = await referenceRepo.getAllSettings();
  if (!settingsMap.auto_reminders_enabled) {
    logger.info('Automated delinquency reminders skipped (disabled in system_settings)');
    return { skipped: true };
  }

  const graceDays = Number(settingsMap.initial_share_grace_days || 7);
  const dueDay = Number(settingsMap.monthly_due_day || 10);
  const currentPeriod = getCurrentBillingPeriod();
  const todayDay = new Date(Date.now() + 3 * 60 * 60 * 1000).getUTCDate();

  const initialUnpaid = await notificationRepo.listUnpaidCompliance({
    queue: 'UNPAID_INITIAL_SHARE',
    minDaysSinceReg: graceDays,
    billingPeriod: currentPeriod,
    page: 1,
    limit: 500,
  });

  let initialDispatched = null;
  if (initialUnpaid.items.length > 0) {
    initialDispatched = await sendMemberNotifications({
      memberIds: initialUnpaid.items.map((m) => m.id),
      obligationType: OBLIGATION_TYPES.UNPAID_INITIAL_SHARE,
      billingPeriod: currentPeriod,
      channels: ['SMS', 'EMAIL', 'TELEGRAM'],
      language: 'bilingual',
      triggeredByAdminId: null,
      triggeredByRole: ROLES.SYSTEM,
    });
  }

  let monthlyDispatched = null;
  if (todayDay >= dueDay) {
    const overdueMonthly = await notificationRepo.listUnpaidCompliance({
      queue: 'OVERDUE_MONTHLY_SAVING',
      billingPeriod: currentPeriod,
      page: 1,
      limit: 500,
    });

    if (overdueMonthly.items.length > 0) {
      monthlyDispatched = await sendMemberNotifications({
        memberIds: overdueMonthly.items.map((m) => m.id),
        obligationType: OBLIGATION_TYPES.OVERDUE_MONTHLY_SAVING,
        billingPeriod: currentPeriod,
        channels: ['SMS', 'EMAIL', 'TELEGRAM'],
        language: 'bilingual',
        triggeredByAdminId: null,
        triggeredByRole: ROLES.SYSTEM,
      });
    }
  }

  logger.info('Scheduled delinquency reminder scan completed', {
    initialCount: initialUnpaid.items.length,
    initialDispatchedCount: initialDispatched?.dispatchedCount || 0,
    monthlyDispatchedCount: monthlyDispatched?.dispatchedCount || 0,
  });

  return { initialDispatched, monthlyDispatched };
}

module.exports = {
  sendMemberNotifications,
  sendTransactionalNotification,
  logVoiceCall,
  retryFailedLog,
  runScheduledDelinquencyReminders,
};
