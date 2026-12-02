const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { withTransaction } = require('../config/db');
const { ACCOUNT_STATUSES, ROLES, OBLIGATION_TYPES } = require('../config/constants');
const userRepo = require('../repositories/user.repo');
const referenceRepo = require('../repositories/reference.repo');
const notificationService = require('./notification.service');
const smsAdapter = require('../adapters/sms.adapter');
const emailAdapter = require('../adapters/email.adapter');
const telegramAdapter = require('../adapters/telegram.adapter');
const { normalizePhoneNumber } = require('../utils/templates');
const { AppError } = require('../utils/errors');
const logger = require('../utils/logger');

function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    memberCode: u.member_code,
    role: u.role,
    assignedRegionId: u.assigned_region_id,
    accountStatus: u.account_status,
    phoneNumber: u.phone_number,
    email: u.email,
    telegramUsername: u.telegram_username,
    telegramLinked: Boolean(u.telegram_chat_id),
    telegramVerifiedAt: u.telegram_verified_at,
    preferredLanguage: u.preferred_language,
    regionCategory: {
      id: u.region_category_id,
      code: u.region_code,
      prefix: u.region_prefix,
      nameEn: u.region_name_en,
      nameAm: u.region_name_am,
      jurisdictionType: u.jurisdiction_type,
      capitalHub: u.capital_hub,
    },
    profile: {
      firstNameEn: u.first_name_en,
      fatherNameEn: u.father_name_en,
      grandfatherNameEn: u.grandfather_name_en,
      fullNameEn: u.full_name_en,
      fullNameAm: u.full_name_am,
      gender: u.gender,
      nationalKebeleId: u.national_kebele_id,
      subCityOrZone: u.sub_city_or_zone,
      woredaKebele: u.woreda_kebele,
      residentialAddress: u.residential_address,
      subscribedShareCount: u.subscribed_share_count,
      approvedShareCount: u.approved_share_count,
      approvedShareAmountEtb: Number(u.approved_share_amount_etb || 0),
      approvedSavingsAmountEtb: Number(u.approved_savings_amount_etb || 0),
      monthlySavingCommitmentEtb: Number(u.monthly_saving_commitment_etb || 0),
      initialSharePaid: Boolean(u.initial_share_paid),
      initialSharePaidAt: u.initial_share_paid_at,
      lastPaidBillingPeriod: u.last_paid_billing_period,
    },
    createdAt: u.created_at,
  };
}

function issueAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      memberCode: user.member_code,
      regionCategoryId: user.region_category_id,
      assignedRegionId: user.assigned_region_id,
    },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );
}

async function issueSessionTokens(user, userAgent = '') {
  const accessToken = issueAccessToken(user);
  const rawRefreshToken = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + env.jwt.refreshExpiresDays * 24 * 60 * 60 * 1000);
  await userRepo.saveRefreshToken({
    userId: user.id,
    tokenHash: hashToken(rawRefreshToken),
    expiresAt,
    userAgent,
  });
  return { accessToken, refreshToken: rawRefreshToken, refreshExpiresAt: expiresAt };
}

async function registerMember(payload, { ipAddress = null, userAgent = '' } = {}) {
  const normalizedPhone = normalizePhoneNumber(payload.phoneNumber);
  const emailLower = payload.email.trim().toLowerCase();
  const regionId = Number(payload.regionCategoryId);

  const region = await referenceRepo.getRegionById(regionId);
  if (!region || !region.is_active) {
    throw new AppError(
      422,
      'እባክዎ የሚገኙበትን ክልል/ከተማ አስተዳደር ከ15ቱ ምድቦች ውስጥ ይምረጡ።',
      'Please select a valid regional category from the 15 standardized regions.',
      'INVALID_REGION_CATEGORY'
    );
  }

  const { map: settingsMap } = await referenceRepo.getAllSettings();
  const minInitialShares = Number(settingsMap.min_initial_shares || 10);
  const defaultMonthly = Number(settingsMap.default_monthly_saving_etb || 1000);

  const subscribedShareCount = Math.max(minInitialShares, Number(payload.subscribedShareCount || minInitialShares));
  const monthlySavingCommitmentEtb = Number(payload.monthlySavingCommitmentEtb || defaultMonthly);

  const passwordHash = await bcrypt.hash(payload.password, env.bcryptRounds);
  const fullNameEn = [payload.firstNameEn, payload.fatherNameEn, payload.grandfatherNameEn]
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join(' ');
  const fullNameAm = String(payload.fullNameAm || fullNameEn).trim();

  const createdUser = await withTransaction(async (conn) => {
    const dup = await userRepo.checkDuplicateMemberFields(
      {
        phoneNumber: normalizedPhone,
        email: emailLower,
        nationalKebeleId: payload.nationalKebeleId.trim(),
      },
      conn
    );

    if (dup) {
      if (dup.phone_number === normalizedPhone) {
        throw new AppError(
          409,
          'ይህ ስልክ ቁጥር አስቀድሞ ተመዝግቧል። እባክዎ ይግቡ ወይም የይለፍ ቃልዎን ያድሱ።',
          'This phone number is already registered. Please sign in or reset your password.',
          'DUPLICATE_PHONE'
        );
      }
      if (dup.email === emailLower) {
        throw new AppError(
          409,
          'ይህ የኢሜይል አድራሻ አስቀድሞ ተመዝግቧል።',
          'This email address is already registered.',
          'DUPLICATE_EMAIL'
        );
      }
      throw new AppError(
        409,
        'ይህ የብሔራዊ/ቀበሌ መታወቂያ ቁጥር አስቀድሞ ተመዝግቧል።',
        'This National / Kebele ID number is already registered.',
        'DUPLICATE_NATIONAL_ID'
      );
    }

    const regYear = new Date(Date.now() + 3 * 60 * 60 * 1000).getUTCFullYear();
    const memberCode = await userRepo.allocateNextMemberCode(region.id, region.member_prefix, regYear, conn);

    const user = await userRepo.createMemberWithProfile(
      {
        memberCode,
        regionCategoryId: region.id,
        role: ROLES.MEMBER,
        accountStatus: ACCOUNT_STATUSES.PENDING_INITIAL_SHARE,
        phoneNumber: normalizedPhone,
        email: emailLower,
        telegramUsername: payload.telegramUsername ? payload.telegramUsername.trim() : null,
        passwordHash,
        preferredLanguage: payload.preferredLanguage || 'am',
        firstNameEn: payload.firstNameEn.trim(),
        fatherNameEn: payload.fatherNameEn.trim(),
        grandfatherNameEn: payload.grandfatherNameEn.trim(),
        fullNameEn,
        fullNameAm,
        gender: payload.gender || 'MALE',
        nationalKebeleId: payload.nationalKebeleId.trim(),
        subCityOrZone: payload.subCityOrZone.trim(),
        woredaKebele: payload.woredaKebele ? payload.woredaKebele.trim() : null,
        residentialAddress: payload.residentialAddress ? payload.residentialAddress.trim() : null,
        subscribedShareCount,
        monthlySavingCommitmentEtb,
      },
      conn
    );

    await referenceRepo.writeAuditLog(
      {
        actorUserId: user.id,
        actionType: 'MEMBER_REGISTERED',
        entityType: 'USER',
        entityId: user.id,
        summaryEn: `Registered ${user.member_code} under ${region.category_code} (${region.name_en})`,
        summaryAm: `አባል ${user.member_code} በ${region.name_am} ምድብ ተመዝግቧል`,
        metadata: { regionCode: region.category_code, subscribedShareCount },
        ipAddress,
      },
      conn
    );

    return user;
  });

  // Fire non-blocking bilingual welcome notification with Initial Share instructions
  notificationService
    .sendTransactionalNotification({
      member: createdUser,
      obligationType: OBLIGATION_TYPES.UNPAID_INITIAL_SHARE,
      templateCode: 'TPL_INITIAL_SHARE_REMINDER',
      channels: ['SMS', 'EMAIL'],
    })
    .catch((err) => logger.warn('Welcome notification failed non-fatally', { error: err.message }));

  const tokens = await issueSessionTokens(createdUser, userAgent);

  return {
    user: sanitizeUser(createdUser),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
}

async function login({ identifier, password, userAgent = '' }) {
  const trimmed = String(identifier || '').trim();
  let user = await userRepo.findByIdentifier(trimmed.toLowerCase());
  if (!user) {
    // Also try normalized E.164 phone lookup
    const normalizedPhone = normalizePhoneNumber(trimmed);
    user = await userRepo.findByIdentifier(normalizedPhone);
  }

  if (!user) {
    throw new AppError(
      401,
      'የገባው ስልክ/ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም።',
      'Invalid phone/email or password.',
      'INVALID_CREDENTIALS'
    );
  }

  if (user.account_status === ACCOUNT_STATUSES.SUSPENDED || user.account_status === ACCOUNT_STATUSES.CLOSED) {
    throw new AppError(
      403,
      'መለያዎ ታግዷል ወይም ተዘግቷል። እባክዎ የማህበሩን አስተዳደር ያግኙ።',
      'Your account is suspended or closed. Please contact cooperative administration.',
      'ACCOUNT_INACTIVE'
    );
  }

  const validPassword = await bcrypt.compare(password, user.password_hash);
  if (!validPassword) {
    throw new AppError(
      401,
      'የገባው ስልክ/ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም።',
      'Invalid phone/email or password.',
      'INVALID_CREDENTIALS'
    );
  }

  const tokens = await issueSessionTokens(user, userAgent);
  return {
    user: sanitizeUser(user),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
}

async function refreshSession(rawRefreshToken, userAgent = '') {
  if (!rawRefreshToken) {
    throw new AppError(401, 'የመግቢያ ጊዜው አልፏል። እባክዎ በድጋሚ ይግቡ።', 'Session expired. Please sign in again.', 'NO_REFRESH_TOKEN');
  }
  const tokenHash = hashToken(rawRefreshToken);
  const existing = await userRepo.findValidRefreshToken(tokenHash);
  if (!existing) {
    throw new AppError(401, 'የመግቢያ ማረጋገጫው ልክ አይደለም።', 'Invalid or expired refresh token.', 'INVALID_REFRESH_TOKEN');
  }

  const user = await userRepo.findById(existing.user_id);
  if (!user) {
    throw new AppError(401, 'ተጠቃሚው አልተገኘም።', 'User not found.', 'USER_NOT_FOUND');
  }

  await userRepo.revokeRefreshToken(tokenHash);
  const tokens = await issueSessionTokens(user, userAgent);
  return {
    user: sanitizeUser(user),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
}

async function logout(rawRefreshToken) {
  if (rawRefreshToken) {
    await userRepo.revokeRefreshToken(hashToken(rawRefreshToken));
  }
}

async function requestPasswordOtp({ identifier, channel = 'EMAIL' }) {
  const trimmed = String(identifier || '').trim();
  let user = await userRepo.findByIdentifier(trimmed.toLowerCase());
  if (!user) user = await userRepo.findByIdentifier(normalizePhoneNumber(trimmed));

  // Avoid user enumeration by returning generic success if not found
  if (!user) {
    return { sent: true };
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await userRepo.createPasswordOtp({
    userId: user.id,
    otpHash: hashToken(otp),
    channel,
    expiresAt,
  });

  const msgAm = `የሙዳይ ብድር እና ቁጠባ የይለፍ ቃል መቀየሪያ ኮድ (OTP): ${otp}። ይህ ኮድ ለ10 ደቂቃ ብቻ ያገለግላል።`;
  const msgEn = `Your MUDAY SACCO password reset OTP code is: ${otp}. Valid for 10 minutes.`;
  const combined = `${msgAm}\n${msgEn}`;

  if (channel === 'SMS') {
    await smsAdapter.sendSms({ to: user.phone_number, message: combined });
  } else if (channel === 'TELEGRAM' && user.telegram_chat_id) {
    await telegramAdapter.sendTelegramMessage({ chatId: user.telegram_chat_id, text: combined });
  } else {
    await emailAdapter.sendEmail({
      to: user.email,
      subject: 'Password Reset Code (OTP) - MUDAY SAVING AND CREDIT COOPERATIVE',
      text: combined,
    });
  }

  logger.info('Password reset OTP issued', { userId: user.id, channel, otp: env.nodeEnv !== 'production' ? otp : '***' });

  return {
    sent: true,
    ...(env.nodeEnv !== 'production' ? { devPreviewOtp: otp } : {}),
  };
}

async function resetPasswordWithOtp({ identifier, otp, newPassword }) {
  const trimmed = String(identifier || '').trim();
  let user = await userRepo.findByIdentifier(trimmed.toLowerCase());
  if (!user) user = await userRepo.findByIdentifier(normalizePhoneNumber(trimmed));
  if (!user) {
    throw new AppError(400, 'የገባው ኮድ ትክክል አይደለም ወይም ጊዜው አልፏል።', 'Invalid or expired OTP code.', 'INVALID_OTP');
  }

  const otpRecord = await userRepo.findValidOtp(user.id, hashToken(String(otp).trim()));
  if (!otpRecord) {
    throw new AppError(400, 'የገባው ኮድ ትክክል አይደለም ወይም ጊዜው አልፏል።', 'Invalid or expired OTP code.', 'INVALID_OTP');
  }

  const newHash = await bcrypt.hash(newPassword, env.bcryptRounds);
  await withTransaction(async (conn) => {
    await userRepo.markOtpUsed(otpRecord.id, conn);
    await userRepo.updatePassword(user.id, newHash, conn);
    await userRepo.revokeAllUserRefreshTokens(user.id, conn);
    await referenceRepo.writeAuditLog(
      {
        actorUserId: user.id,
        actionType: 'PASSWORD_RESET',
        entityType: 'USER',
        entityId: user.id,
        summaryEn: `Password reset completed via ${otpRecord.channel} OTP`,
        summaryAm: `የይለፍ ቃል በ${otpRecord.channel} OTP ተቀይሯል`,
      },
      conn
    );
  });

  return { reset: true };
}

async function createTelegramDeepLink(userId) {
  const token = `tg_${crypto.randomBytes(16).toString('hex')}`;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await userRepo.createTelegramLinkToken(userId, token, expiresAt);
  return {
    verificationToken: token,
    deepLinkUrl: telegramAdapter.buildTelegramDeepLink(token),
    botUsername: env.notifications.telegram.botUsername,
    expiresAt,
  };
}

async function verifyTelegramLink({ verificationToken, chatId, telegramUsername }) {
  const updated = await userRepo.consumeTelegramLinkToken(
    verificationToken,
    chatId || `DEV-${Date.now()}`,
    telegramUsername
  );
  if (!updated) {
    throw new AppError(
      400,
      'የቴሌግራም ማገናኛ ኮድ ልክ አይደለም ወይም ጊዜው አልፏል።',
      'Invalid or expired Telegram verification token.',
      'INVALID_TG_TOKEN'
    );
  }
  return sanitizeUser(updated);
}

module.exports = {
  sanitizeUser,
  registerMember,
  login,
  refreshSession,
  logout,
  requestPasswordOtp,
  resetPasswordWithOtp,
  createTelegramDeepLink,
  verifyTelegramLink,
};
