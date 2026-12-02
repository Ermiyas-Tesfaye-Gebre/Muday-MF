const { query } = require('../config/db');

const USER_WITH_PROFILE_SELECT = `
  SELECT
    u.id, u.member_code, u.region_category_id, u.role, u.assigned_region_id, u.account_status,
    u.phone_number, u.email, u.telegram_username, u.telegram_chat_id, u.telegram_verified_at,
    u.password_hash, u.preferred_language, u.created_at, u.updated_at,
    rc.category_code AS region_code, rc.member_prefix AS region_prefix,
    rc.name_en AS region_name_en, rc.name_am AS region_name_am,
    rc.jurisdiction_type, rc.capital_hub,
    mp.first_name_en, mp.father_name_en, mp.grandfather_name_en,
    mp.full_name_en, mp.full_name_am, mp.gender, mp.national_kebele_id,
    mp.sub_city_or_zone, mp.woreda_kebele, mp.residential_address,
    mp.subscribed_share_count, mp.approved_share_count,
    mp.approved_share_amount_etb, mp.approved_savings_amount_etb,
    mp.monthly_saving_commitment_etb, mp.initial_share_paid,
    mp.initial_share_paid_at, mp.last_paid_billing_period, mp.last_notified_at
  FROM users u
  JOIN member_profiles mp ON u.id = mp.user_id
  JOIN regional_categories rc ON u.region_category_id = rc.id
`;

async function findById(id, conn = null) {
  const exec = conn ? conn.execute.bind(conn) : require('../config/db').pool.execute.bind(require('../config/db').pool);
  const [rows] = await exec(`${USER_WITH_PROFILE_SELECT} WHERE u.id = ?`, [id]);
  return rows[0] || null;
}

async function findByIdentifier(identifier) {
  const rows = await query(
    `${USER_WITH_PROFILE_SELECT} WHERE u.phone_number = ? OR u.email = ? OR u.member_code = ? LIMIT 1`,
    [identifier, identifier, identifier]
  );
  return rows[0] || null;
}

async function checkDuplicateMemberFields({ phoneNumber, email, nationalKebeleId }, conn = null) {
  const exec = conn ? conn.execute.bind(conn) : require('../config/db').pool.execute.bind(require('../config/db').pool);
  const [rows] = await exec(
    `SELECT u.phone_number, u.email, mp.national_kebele_id
     FROM users u
     JOIN member_profiles mp ON u.id = mp.user_id
     WHERE u.phone_number = ? OR u.email = ? OR mp.national_kebele_id = ?
     LIMIT 1`,
    [phoneNumber, email, nationalKebeleId]
  );
  return rows[0] || null;
}

async function allocateNextMemberCode(regionCategoryId, memberPrefix, year, conn) {
  await conn.execute(
    `INSERT INTO member_code_sequences (region_category_id, reg_year, last_seq)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE last_seq = LAST_INSERT_ID(last_seq + 1)`,
    [regionCategoryId, year]
  );
  const [rows] = await conn.execute(
    `SELECT last_seq FROM member_code_sequences WHERE region_category_id = ? AND reg_year = ?`,
    [regionCategoryId, year]
  );
  const seq = rows[0].last_seq;
  return `${memberPrefix}-${year}-${String(seq).padStart(6, '0')}`;
}

async function createMemberWithProfile(data, conn) {
  const [userRes] = await conn.execute(
    `INSERT INTO users (
      member_code, region_category_id, role, account_status, phone_number, email,
      telegram_username, password_hash, preferred_language
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.memberCode,
      data.regionCategoryId,
      data.role || 'MEMBER',
      data.accountStatus || 'PENDING_INITIAL_SHARE',
      data.phoneNumber,
      data.email,
      data.telegramUsername || null,
      data.passwordHash,
      data.preferredLanguage || 'am',
    ]
  );
  const userId = userRes.insertId;

  await conn.execute(
    `INSERT INTO member_profiles (
      user_id, first_name_en, father_name_en, grandfather_name_en, full_name_en, full_name_am,
      gender, national_kebele_id, sub_city_or_zone, woreda_kebele, residential_address,
      subscribed_share_count, monthly_saving_commitment_etb
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      data.firstNameEn,
      data.fatherNameEn,
      data.grandfatherNameEn,
      data.fullNameEn,
      data.fullNameAm,
      data.gender || 'MALE',
      data.nationalKebeleId,
      data.subCityOrZone,
      data.woredaKebele || null,
      data.residentialAddress || null,
      data.subscribedShareCount,
      data.monthlySavingCommitmentEtb,
    ]
  );

  return findById(userId, conn);
}

async function saveRefreshToken({ userId, tokenHash, expiresAt, userAgent }) {
  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent) VALUES (?, ?, ?, ?)`,
    [userId, tokenHash, expiresAt, userAgent ? userAgent.slice(0, 255) : null]
  );
}

async function findValidRefreshToken(tokenHash) {
  const rows = await query(
    `SELECT * FROM refresh_tokens WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > NOW() LIMIT 1`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function revokeRefreshToken(tokenHash) {
  await query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ?`, [tokenHash]);
}

async function revokeAllUserRefreshTokens(userId, conn = null) {
  const sql = `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL`;
  if (conn) await conn.execute(sql, [userId]);
  else await query(sql, [userId]);
}

async function createPasswordOtp({ userId, otpHash, channel, expiresAt }) {
  await query(
    `INSERT INTO password_reset_otps (user_id, otp_hash, channel, expires_at) VALUES (?, ?, ?, ?)`,
    [userId, otpHash, channel, expiresAt]
  );
}

async function findValidOtp(userId, otpHash) {
  const rows = await query(
    `SELECT * FROM password_reset_otps
     WHERE user_id = ? AND otp_hash = ? AND used_at IS NULL AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [userId, otpHash]
  );
  return rows[0] || null;
}

async function markOtpUsed(id, conn) {
  await conn.execute(`UPDATE password_reset_otps SET used_at = NOW() WHERE id = ?`, [id]);
}

async function updatePassword(userId, passwordHash, conn = null) {
  const sql = `UPDATE users SET password_hash = ? WHERE id = ?`;
  if (conn) await conn.execute(sql, [passwordHash, userId]);
  else await query(sql, [passwordHash, userId]);
}

async function createTelegramLinkToken(userId, token, expiresAt) {
  await query(`INSERT INTO telegram_link_tokens (user_id, token, expires_at) VALUES (?, ?, ?)`, [
    userId,
    token,
    expiresAt,
  ]);
}

async function consumeTelegramLinkToken(token, chatId, telegramUsername) {
  const rows = await query(
    `SELECT * FROM telegram_link_tokens WHERE token = ? AND consumed_at IS NULL AND expires_at > NOW() LIMIT 1`,
    [token]
  );
  const row = rows[0];
  if (!row) return null;

  await query(`UPDATE telegram_link_tokens SET consumed_at = NOW() WHERE id = ?`, [row.id]);
  await query(
    `UPDATE users
     SET telegram_chat_id = ?, telegram_username = COALESCE(?, telegram_username), telegram_verified_at = NOW()
     WHERE id = ?`,
    [String(chatId), telegramUsername || null, row.user_id]
  );
  return findById(row.user_id);
}

async function updateProfileAndPreferences(userId, { preferredLanguage, telegramUsername, subCityOrZone, woredaKebele, residentialAddress }) {
  await query(
    `UPDATE users SET preferred_language = COALESCE(?, preferred_language), telegram_username = COALESCE(?, telegram_username) WHERE id = ?`,
    [preferredLanguage || null, telegramUsername !== undefined ? telegramUsername : null, userId]
  );
  await query(
    `UPDATE member_profiles
     SET sub_city_or_zone = COALESCE(?, sub_city_or_zone),
         woreda_kebele = COALESCE(?, woreda_kebele),
         residential_address = COALESCE(?, residential_address)
     WHERE user_id = ?`,
    [subCityOrZone || null, woredaKebele !== undefined ? woredaKebele : null, residentialAddress !== undefined ? residentialAddress : null, userId]
  );
  return findById(userId);
}

async function listMembersDirectory({ regionCategoryId, accountStatus, role = 'MEMBER', search, page = 1, limit = 25 }) {
  const conditions = [];
  const params = [];

  if (role && role !== 'ALL') {
    conditions.push('u.role = ?');
    params.push(role);
  }
  if (regionCategoryId) {
    conditions.push('u.region_category_id = ?');
    params.push(Number(regionCategoryId));
  }
  if (accountStatus && accountStatus !== 'ALL') {
    conditions.push('u.account_status = ?');
    params.push(accountStatus);
  }
  if (search) {
    const like = `%${search.trim()}%`;
    conditions.push(
      `(u.member_code LIKE ? OR u.phone_number LIKE ? OR u.email LIKE ? OR mp.full_name_en LIKE ? OR mp.full_name_am LIKE ?)`
    );
    params.push(like, like, like, like, like);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const items = await query(
    `SELECT
       u.id, u.member_code, u.region_category_id, u.role, u.assigned_region_id, u.account_status,
       u.phone_number, u.email, u.telegram_username, u.telegram_chat_id, u.telegram_verified_at,
       u.preferred_language, u.created_at,
       rc.category_code AS region_code, rc.name_en AS region_name_en, rc.name_am AS region_name_am,
       mp.full_name_en, mp.full_name_am, mp.gender, mp.national_kebele_id,
       mp.sub_city_or_zone, mp.woreda_kebele, mp.subscribed_share_count,
       mp.approved_share_count, mp.approved_share_amount_etb, mp.approved_savings_amount_etb,
       mp.monthly_saving_commitment_etb, mp.initial_share_paid, mp.last_paid_billing_period, mp.last_notified_at
     FROM users u
     JOIN member_profiles mp ON u.id = mp.user_id
     JOIN regional_categories rc ON u.region_category_id = rc.id
     ${whereSql}
     ORDER BY u.created_at DESC
     LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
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

async function updateUserRoleOrRegion(userId, { role, assignedRegionId, regionCategoryId, accountStatus }) {
  const fields = [];
  const params = [];
  if (role) {
    fields.push('role = ?');
    params.push(role);
  }
  if (assignedRegionId !== undefined) {
    fields.push('assigned_region_id = ?');
    params.push(assignedRegionId || null);
  }
  if (regionCategoryId) {
    fields.push('region_category_id = ?');
    params.push(Number(regionCategoryId));
  }
  if (accountStatus) {
    fields.push('account_status = ?');
    params.push(accountStatus);
  }
  if (!fields.length) return findById(userId);
  params.push(userId);
  await query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
  return findById(userId);
}

module.exports = {
  findById,
  findByIdentifier,
  checkDuplicateMemberFields,
  allocateNextMemberCode,
  createMemberWithProfile,
  saveRefreshToken,
  findValidRefreshToken,
  revokeRefreshToken,
  revokeAllUserRefreshTokens,
  createPasswordOtp,
  findValidOtp,
  markOtpUsed,
  updatePassword,
  createTelegramLinkToken,
  consumeTelegramLinkToken,
  updateProfileAndPreferences,
  listMembersDirectory,
  updateUserRoleOrRegion,
};
