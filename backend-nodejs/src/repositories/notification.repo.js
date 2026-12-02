const { query } = require('../config/db');

async function listTemplates() {
  return query(`SELECT * FROM notification_templates ORDER BY id ASC`);
}

async function getTemplateByCode(templateCode) {
  const rows = await query(`SELECT * FROM notification_templates WHERE template_code = ? LIMIT 1`, [templateCode]);
  return rows[0] || null;
}

async function updateTemplate(id, { titleEn, titleAm, subjectEn, subjectAm, bodyEn, bodyAm, isActive }) {
  await query(
    `UPDATE notification_templates
     SET title_en = COALESCE(?, title_en),
         title_am = COALESCE(?, title_am),
         subject_en = COALESCE(?, subject_en),
         subject_am = COALESCE(?, subject_am),
         body_en = COALESCE(?, body_en),
         body_am = COALESCE(?, body_am),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [
      titleEn || null,
      titleAm || null,
      subjectEn || null,
      subjectAm || null,
      bodyEn || null,
      bodyAm || null,
      isActive !== undefined ? Boolean(isActive) : null,
      id,
    ]
  );
  const rows = await query(`SELECT * FROM notification_templates WHERE id = ?`, [id]);
  return rows[0] || null;
}

async function listUnpaidCompliance({
  queue = 'UNPAID_INITIAL_SHARE',
  regionCategoryId = null,
  billingPeriod,
  minDaysSinceReg = 0,
  search = '',
  page = 1,
  limit = 25,
}) {
  const conditions = [`u.role = 'MEMBER'`];
  const params = [];

  if (regionCategoryId) {
    conditions.push('u.region_category_id = ?');
    params.push(Number(regionCategoryId));
  }
  if (search) {
    const like = `%${search.trim()}%`;
    conditions.push(
      `(u.member_code LIKE ? OR u.phone_number LIKE ? OR u.email LIKE ? OR mp.full_name_en LIKE ? OR mp.full_name_am LIKE ?)`
    );
    params.push(like, like, like, like, like);
  }

  if (queue === 'UNPAID_INITIAL_SHARE') {
    conditions.push(`(u.account_status = 'PENDING_INITIAL_SHARE' OR mp.initial_share_paid = FALSE)`);
    if (Number(minDaysSinceReg) > 0) {
      conditions.push(`TIMESTAMPDIFF(DAY, u.created_at, NOW()) >= ?`);
      params.push(Number(minDaysSinceReg));
    }
  } else {
    // OVERDUE_MONTHLY_SAVING: Active members who paid initial share but have no non-rejected monthly payment for billingPeriod
    conditions.push(`u.account_status = 'ACTIVE_MEMBER'`);
    conditions.push(`mp.initial_share_paid = TRUE`);
    conditions.push(`NOT EXISTS (
      SELECT 1 FROM payments pm
      WHERE pm.user_id = u.id
        AND pm.billing_period = ?
        AND pm.verification_status != 'REJECTED'
        AND pm.payment_type IN ('MONTHLY_SAVING', 'COMBINED_SHARE_AND_SAVING')
    )`);
    params.push(billingPeriod);
  }

  const whereSql = `WHERE ${conditions.join(' AND ')}`;
  const offset = (Number(page) - 1) * Number(limit);

  const items = await query(
    `SELECT
       u.id, u.member_code, u.region_category_id, u.account_status,
       u.phone_number, u.email, u.telegram_username, u.telegram_chat_id, u.preferred_language, u.created_at,
       TIMESTAMPDIFF(DAY, u.created_at, NOW()) AS days_since_registration,
       rc.category_code AS region_code, rc.name_en AS region_name_en, rc.name_am AS region_name_am,
       mp.full_name_en, mp.full_name_am, mp.subscribed_share_count,
       mp.monthly_saving_commitment_etb, mp.last_paid_billing_period, mp.last_notified_at,
       (SELECT COUNT(*) FROM payments p WHERE p.user_id = u.id AND p.verification_status = 'PENDING') AS pending_receipts_count
     FROM users u
     JOIN member_profiles mp ON u.id = mp.user_id
     JOIN regional_categories rc ON u.region_category_id = rc.id
     ${whereSql}
     ORDER BY u.created_at ASC
     LIMIT ${Number(limit)} OFFSET ${offset}`,
    params
  );

  const [countRow] = await query(
    `SELECT COUNT(*) AS total
     FROM users u
     JOIN member_profiles mp ON u.id = mp.user_id
     ${whereSql}`,
    params
  );

  return { items, total: countRow.total };
}

async function hasRecentNotification(userId, obligationType, throttleHours, channel) {
  if (!throttleHours || throttleHours <= 0) return false;
  const rows = await query(
    `SELECT id, sent_at FROM notification_logs
     WHERE user_id = ? AND obligation_type = ? AND channel = ?
       AND delivery_status IN ('SENT', 'DELIVERED')
       AND sent_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
     LIMIT 1`,
    [userId, obligationType, channel, Number(throttleHours)]
  );
  return Boolean(rows[0]);
}

async function createNotificationLog(data) {
  const res = await query(
    `INSERT INTO notification_logs (
      batch_id, user_id, region_category_id, obligation_type, billing_period,
      channel, recipient_address, language_sent, template_code, message_body,
      delivery_status, provider_message_id, provider_error, call_outcome_note, triggered_by_admin_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.batchId || null,
      data.userId,
      data.regionCategoryId,
      data.obligationType,
      data.billingPeriod || null,
      data.channel,
      data.recipientAddress,
      data.languageSent || 'bilingual',
      data.templateCode || null,
      data.messageBody,
      data.deliveryStatus || 'QUEUED',
      data.providerMessageId || null,
      data.providerError || null,
      data.callOutcomeNote || null,
      data.triggeredByAdminId || null,
    ]
  );
  if (data.deliveryStatus === 'SENT' || data.deliveryStatus === 'DELIVERED') {
    await query(`UPDATE member_profiles SET last_notified_at = NOW() WHERE user_id = ?`, [data.userId]);
  }
  return res.insertId;
}

async function findLogById(id) {
  const rows = await query(
    `SELECT nl.*, u.member_code, u.phone_number, u.email, u.telegram_chat_id,
            mp.full_name_en, mp.full_name_am, rc.category_code AS region_code, rc.name_en AS region_name_en, rc.name_am AS region_name_am
     FROM notification_logs nl
     JOIN users u ON nl.user_id = u.id
     JOIN member_profiles mp ON u.id = mp.user_id
     JOIN regional_categories rc ON nl.region_category_id = rc.id
     WHERE nl.id = ?`,
    [id]
  );
  return rows[0] || null;
}

async function updateLogResult(id, { deliveryStatus, providerMessageId, providerError }) {
  await query(
    `UPDATE notification_logs
     SET delivery_status = ?, provider_message_id = ?, provider_error = ?, sent_at = NOW()
     WHERE id = ?`,
    [deliveryStatus, providerMessageId || null, providerError || null, id]
  );
  return findLogById(id);
}

async function listNotificationLogs({ channel = 'ALL', deliveryStatus = 'ALL', regionCategoryId = null, search = '', page = 1, limit = 30 }) {
  const conditions = [];
  const params = [];

  if (channel && channel !== 'ALL') {
    conditions.push('nl.channel = ?');
    params.push(channel);
  }
  if (deliveryStatus && deliveryStatus !== 'ALL') {
    conditions.push('nl.delivery_status = ?');
    params.push(deliveryStatus);
  }
  if (regionCategoryId) {
    conditions.push('nl.region_category_id = ?');
    params.push(Number(regionCategoryId));
  }
  if (search) {
    const like = `%${search.trim()}%`;
    conditions.push(
      `(u.member_code LIKE ? OR mp.full_name_en LIKE ? OR mp.full_name_am LIKE ? OR nl.recipient_address LIKE ?)`
    );
    params.push(like, like, like, like);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (Number(page) - 1) * Number(limit);

  const items = await query(
    `SELECT nl.*, u.member_code, mp.full_name_en, mp.full_name_am,
            rc.category_code AS region_code, rc.name_en AS region_name_en, rc.name_am AS region_name_am,
            amp.full_name_en AS triggered_by_name
     FROM notification_logs nl
     JOIN users u ON nl.user_id = u.id
     JOIN member_profiles mp ON u.id = mp.user_id
     JOIN regional_categories rc ON nl.region_category_id = rc.id
     LEFT JOIN member_profiles amp ON nl.triggered_by_admin_id = amp.user_id
     ${whereSql}
     ORDER BY nl.sent_at DESC, nl.id DESC
     LIMIT ${Number(limit)} OFFSET ${offset}`,
    params
  );

  const [countRow] = await query(
    `SELECT COUNT(*) AS total
     FROM notification_logs nl
     JOIN users u ON nl.user_id = u.id
     JOIN member_profiles mp ON u.id = mp.user_id
     ${whereSql}`,
    params
  );

  return { items, total: countRow.total };
}

module.exports = {
  listTemplates,
  getTemplateByCode,
  updateTemplate,
  listUnpaidCompliance,
  hasRecentNotification,
  createNotificationLog,
  findLogById,
  updateLogResult,
  listNotificationLogs,
};
