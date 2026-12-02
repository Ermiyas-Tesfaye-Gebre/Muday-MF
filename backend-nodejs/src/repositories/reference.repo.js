const { query } = require('../config/db');

async function getActiveRegions() {
  return query(
    `SELECT id, category_code, member_prefix, name_en, name_am, jurisdiction_type, capital_hub, display_order
     FROM regional_categories
     WHERE is_active = TRUE
     ORDER BY display_order ASC`
  );
}

async function getRegionById(id, conn = null) {
  const exec = conn ? conn.execute.bind(conn) : require('../config/db').pool.execute.bind(require('../config/db').pool);
  const [rows] = await exec(
    `SELECT id, category_code, member_prefix, name_en, name_am, jurisdiction_type, capital_hub, is_active
     FROM regional_categories WHERE id = ?`,
    [id]
  );
  return rows[0] || null;
}

async function getPartnerBanks(includeInactive = false) {
  const where = includeInactive ? '' : 'WHERE is_active = TRUE';
  return query(
    `SELECT id, bank_code, bank_name_en, bank_name_am, muday_account_number, is_active
     FROM partner_banks ${where}
     ORDER BY id ASC`
  );
}

async function getBankById(id) {
  const rows = await query(
    `SELECT id, bank_code, bank_name_en, bank_name_am, muday_account_number, is_active
     FROM partner_banks WHERE id = ?`,
    [id]
  );
  return rows[0] || null;
}

async function createOrUpdateBank({ id, bankCode, bankNameEn, bankNameAm, mudayAccountNumber, isActive = true }) {
  if (id) {
    await query(
      `UPDATE partner_banks
       SET bank_code = ?, bank_name_en = ?, bank_name_am = ?, muday_account_number = ?, is_active = ?
       WHERE id = ?`,
      [bankCode, bankNameEn, bankNameAm, mudayAccountNumber, Boolean(isActive), id]
    );
    return getBankById(id);
  }
  const res = await query(
    `INSERT INTO partner_banks (bank_code, bank_name_en, bank_name_am, muday_account_number, is_active)
     VALUES (?, ?, ?, ?, ?)`,
    [bankCode, bankNameEn, bankNameAm, mudayAccountNumber, Boolean(isActive)]
  );
  return getBankById(res.insertId);
}

async function getAllSettings() {
  const rows = await query(
    `SELECT setting_key, setting_value, value_type, description_en, description_am, updated_at
     FROM system_settings ORDER BY setting_key ASC`
  );
  const map = {};
  for (const r of rows) {
    if (r.value_type === 'NUMBER') map[r.setting_key] = Number(r.setting_value);
    else if (r.value_type === 'BOOLEAN') map[r.setting_key] = r.setting_value === 'true';
    else map[r.setting_key] = r.setting_value;
  }
  return { list: rows, map };
}

async function updateSetting(settingKey, settingValue, adminUserId) {
  await query(
    `UPDATE system_settings SET setting_value = ?, updated_by_admin_id = ? WHERE setting_key = ?`,
    [String(settingValue), adminUserId, settingKey]
  );
}

async function createContactInquiry({ fullName, phone, email, regionCategoryId, subject, message }) {
  const res = await query(
    `INSERT INTO contact_inquiries (full_name, phone, email, region_category_id, subject, message)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [fullName, phone, email || null, regionCategoryId || null, subject, message]
  );
  return res.insertId;
}

async function listContactInquiries({ status = 'ALL', page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;
  const where = status && status !== 'ALL' ? 'WHERE ci.status = ?' : '';
  const params = status && status !== 'ALL' ? [status] : [];
  const rows = await query(
    `SELECT ci.*, rc.category_code, rc.name_en AS region_name_en, rc.name_am AS region_name_am
     FROM contact_inquiries ci
     LEFT JOIN regional_categories rc ON ci.region_category_id = rc.id
     ${where}
     ORDER BY ci.created_at DESC
     LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
    params
  );
  const [countRow] = await query(`SELECT COUNT(*) AS total FROM contact_inquiries ci ${where}`, params);
  return { items: rows, total: countRow.total };
}

async function updateContactInquiryStatus(id, status, adminNote) {
  await query(`UPDATE contact_inquiries SET status = ?, admin_note = ? WHERE id = ?`, [
    status,
    adminNote || null,
    id,
  ]);
}

async function writeAuditLog(
  { actorUserId = null, actionType, entityType, entityId, summaryEn, summaryAm, metadata = null, ipAddress = null },
  conn = null
) {
  const sql = `INSERT INTO audit_logs
    (actor_user_id, action_type, entity_type, entity_id, summary_en, summary_am, metadata_json, ip_address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  const params = [
    actorUserId,
    actionType,
    entityType,
    String(entityId),
    summaryEn,
    summaryAm,
    metadata ? JSON.stringify(metadata) : null,
    ipAddress,
  ];
  if (conn) {
    await conn.execute(sql, params);
  } else {
    await query(sql, params);
  }
}

async function listAuditLogs({ actionType = 'ALL', page = 1, limit = 30 }) {
  const offset = (page - 1) * limit;
  const where = actionType && actionType !== 'ALL' ? 'WHERE al.action_type = ?' : '';
  const params = actionType && actionType !== 'ALL' ? [actionType] : [];
  const items = await query(
    `SELECT al.*, u.member_code AS actor_member_code, mp.full_name_en AS actor_name_en
     FROM audit_logs al
     LEFT JOIN users u ON al.actor_user_id = u.id
     LEFT JOIN member_profiles mp ON u.id = mp.user_id
     ${where}
     ORDER BY al.created_at DESC
     LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
    params
  );
  const [countRow] = await query(`SELECT COUNT(*) AS total FROM audit_logs al ${where}`, params);
  return { items, total: countRow.total };
}

async function getPublicStats() {
  const [memberAgg] = await query(
    `SELECT
       COUNT(CASE WHEN u.role = 'MEMBER' THEN 1 END) AS totalMembers,
       COUNT(CASE WHEN u.role = 'MEMBER' AND u.account_status = 'ACTIVE_MEMBER' THEN 1 END) AS activeMembers,
       COALESCE(SUM(CASE WHEN u.role = 'MEMBER' THEN mp.approved_share_amount_etb ELSE 0 END), 0) AS totalShareCapitalEtb,
       COALESCE(SUM(CASE WHEN u.role = 'MEMBER' THEN mp.approved_savings_amount_etb ELSE 0 END), 0) AS totalSavingsEtb
     FROM users u
     JOIN member_profiles mp ON u.id = mp.user_id`
  );
  const [regionCount] = await query(`SELECT COUNT(*) AS totalRegions FROM regional_categories WHERE is_active = TRUE`);
  const [bankCount] = await query(`SELECT COUNT(*) AS totalBanks FROM partner_banks WHERE is_active = TRUE`);
  return {
    totalMembers: memberAgg.totalMembers || 0,
    activeMembers: memberAgg.activeMembers || 0,
    totalShareCapitalEtb: Number(memberAgg.totalShareCapitalEtb || 0),
    totalSavingsEtb: Number(memberAgg.totalSavingsEtb || 0),
    totalRegions: regionCount.totalRegions || 15,
    totalPartnerBanks: bankCount.totalBanks || 0,
  };
}

module.exports = {
  getActiveRegions,
  getRegionById,
  getPartnerBanks,
  getBankById,
  createOrUpdateBank,
  getAllSettings,
  updateSetting,
  createContactInquiry,
  listContactInquiries,
  updateContactInquiryStatus,
  writeAuditLog,
  listAuditLogs,
  getPublicStats,
};
