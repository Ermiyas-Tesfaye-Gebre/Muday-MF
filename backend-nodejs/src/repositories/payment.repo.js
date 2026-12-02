const { query } = require('../config/db');

const PAYMENT_DETAIL_SELECT = `
  SELECT
    p.*,
    u.member_code, u.phone_number, u.email, u.telegram_chat_id, u.preferred_language, u.account_status,
    mp.full_name_en, mp.full_name_am, mp.subscribed_share_count, mp.approved_share_count,
    mp.approved_share_amount_etb, mp.approved_savings_amount_etb, mp.initial_share_paid,
    rc.category_code AS region_code, rc.name_en AS region_name_en, rc.name_am AS region_name_am,
    pb.bank_code, pb.bank_name_en, pb.bank_name_am, pb.muday_account_number,
    vmp.full_name_en AS verified_by_name_en, vmp.full_name_am AS verified_by_name_am
  FROM payments p
  JOIN users u ON p.user_id = u.id
  JOIN member_profiles mp ON u.id = mp.user_id
  JOIN regional_categories rc ON p.member_region_id = rc.id
  JOIN partner_banks pb ON p.bank_id = pb.id
  LEFT JOIN member_profiles vmp ON p.verified_by_admin_id = vmp.user_id
`;

async function findNonRejectedByBankRef(bankId, bankReferenceNo, conn) {
  const [rows] = await conn.execute(
    `SELECT id, payment_tracking_no, verification_status, created_at
     FROM payments
     WHERE bank_id = ? AND bank_reference_no = ? AND verification_status != 'REJECTED'
     LIMIT 1 FOR UPDATE`,
    [bankId, bankReferenceNo]
  );
  return rows[0] || null;
}

async function createPayment(data, allocations, conn) {
  const tempTracking = `TEMP-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const [res] = await conn.execute(
    `INSERT INTO payments (
      payment_tracking_no, user_id, member_region_id, payment_type, billing_period,
      amount_paid_etb, share_component_etb, saving_component_etb, payment_date,
      payment_location_city, bank_id, bank_branch_name, bank_reference_no,
      receipt_file_path, receipt_original_name, receipt_mime_type, receipt_file_hash,
      member_note, verification_status, resubmitted_from_payment_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
    [
      tempTracking,
      data.userId,
      data.memberRegionId,
      data.paymentType,
      data.billingPeriod,
      data.amountPaidEtb,
      data.shareComponentEtb,
      data.savingComponentEtb,
      data.paymentDate,
      data.paymentLocationCity,
      data.bankId,
      data.bankBranchName,
      data.bankReferenceNo,
      data.receiptFilePath,
      data.receiptOriginalName,
      data.receiptMimeType,
      data.receiptFileHash,
      data.memberNote || null,
      data.resubmittedFromPaymentId || null,
    ]
  );

  const paymentId = res.insertId;
  const year = new Date().getUTCFullYear();
  const trackingNo = `PAY-${year}-${String(paymentId).padStart(6, '0')}`;
  await conn.execute(`UPDATE payments SET payment_tracking_no = ? WHERE id = ?`, [trackingNo, paymentId]);

  for (const alloc of allocations) {
    await conn.execute(
      `INSERT INTO payment_allocations (payment_id, allocation_category, allocated_amount_etb, allocated_share_count, billing_period)
       VALUES (?, ?, ?, ?, ?)`,
      [paymentId, alloc.category, alloc.amountEtb, alloc.shareCount || 0, data.billingPeriod]
    );
  }

  return findById(paymentId, conn);
}

async function findById(id, conn = null) {
  const exec = conn ? conn.execute.bind(conn) : require('../config/db').pool.execute.bind(require('../config/db').pool);
  const [rows] = await exec(`${PAYMENT_DETAIL_SELECT} WHERE p.id = ?`, [id]);
  if (!rows[0]) return null;
  const [allocRows] = await exec(`SELECT * FROM payment_allocations WHERE payment_id = ? ORDER BY id ASC`, [id]);
  return { ...rows[0], allocations: allocRows };
}

async function findByIdForUpdate(id, conn) {
  const [rows] = await conn.execute(`SELECT * FROM payments WHERE id = ? FOR UPDATE`, [id]);
  if (!rows[0]) return null;
  const [allocRows] = await conn.execute(`SELECT * FROM payment_allocations WHERE payment_id = ?`, [id]);
  return { ...rows[0], allocations: allocRows };
}

async function listPayments(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.userId) {
    conditions.push('p.user_id = ?');
    params.push(Number(filters.userId));
  }
  if (filters.regionCategoryId) {
    conditions.push('p.member_region_id = ?');
    params.push(Number(filters.regionCategoryId));
  }
  if (filters.regionCode) {
    conditions.push('rc.category_code = ?');
    params.push(filters.regionCode);
  }
  if (filters.status && filters.status !== 'ALL') {
    conditions.push('p.verification_status = ?');
    params.push(filters.status);
  }
  if (filters.paymentType && filters.paymentType !== 'ALL') {
    conditions.push('p.payment_type = ?');
    params.push(filters.paymentType);
  }
  if (filters.bankId) {
    conditions.push('p.bank_id = ?');
    params.push(Number(filters.bankId));
  }
  if (filters.billingPeriod) {
    conditions.push('p.billing_period = ?');
    params.push(filters.billingPeriod);
  }
  if (filters.location) {
    conditions.push('(p.payment_location_city LIKE ? OR p.bank_branch_name LIKE ?)');
    const likeLoc = `%${filters.location.trim()}%`;
    params.push(likeLoc, likeLoc);
  }
  if (filters.search) {
    const like = `%${filters.search.trim()}%`;
    conditions.push(
      `(u.member_code LIKE ? OR u.phone_number LIKE ? OR mp.full_name_en LIKE ? OR mp.full_name_am LIKE ? OR p.bank_reference_no LIKE ? OR p.payment_tracking_no LIKE ?)`
    );
    params.push(like, like, like, like, like, like);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.min(100, Math.max(1, Number(filters.limit || 20)));
  const offset = (page - 1) * limit;

  const items = await query(
    `${PAYMENT_DETAIL_SELECT}
     ${whereSql}
     ORDER BY p.created_at DESC
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  const [agg] = await query(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(p.amount_paid_etb), 0) AS totalAmountEtb,
       COALESCE(SUM(CASE WHEN p.verification_status = 'APPROVED' THEN p.amount_paid_etb ELSE 0 END), 0) AS approvedAmountEtb,
       COALESCE(SUM(CASE WHEN p.verification_status = 'PENDING' THEN p.amount_paid_etb ELSE 0 END), 0) AS pendingAmountEtb,
       COUNT(CASE WHEN p.verification_status = 'PENDING' THEN 1 END) AS pendingCount
     FROM payments p
     JOIN users u ON p.user_id = u.id
     JOIN member_profiles mp ON u.id = mp.user_id
     JOIN regional_categories rc ON p.member_region_id = rc.id
     ${whereSql}`,
    params
  );

  return {
    items,
    total: agg.total || 0,
    summary: {
      totalAmountEtb: Number(agg.totalAmountEtb || 0),
      approvedAmountEtb: Number(agg.approvedAmountEtb || 0),
      pendingAmountEtb: Number(agg.pendingAmountEtb || 0),
      pendingCount: agg.pendingCount || 0,
    },
  };
}

async function getMemberMonthlyStatus(userId, billingPeriod) {
  const rows = await query(
    `SELECT id, payment_tracking_no, payment_type, verification_status, amount_paid_etb, saving_component_etb
     FROM payments
     WHERE user_id = ? AND billing_period = ? AND verification_status != 'REJECTED'
       AND payment_type IN ('MONTHLY_SAVING', 'COMBINED_SHARE_AND_SAVING')
     ORDER BY created_at DESC LIMIT 1`,
    [userId, billingPeriod]
  );
  return rows[0] || null;
}

async function getRegionalSummary(billingPeriod) {
  const rows = await query(
    `SELECT
       rc.id AS region_category_id,
       rc.category_code,
       rc.member_prefix,
       rc.name_en,
       rc.name_am,
       rc.jurisdiction_type,
       rc.capital_hub,
       COALESCE(m.total_members, 0) AS total_members,
       COALESCE(m.active_members, 0) AS active_members,
       COALESCE(m.unpaid_initial_share_members, 0) AS unpaid_initial_share_members,
       COALESCE(m.paid_monthly_members, 0) AS paid_monthly_members,
       COALESCE(m.overdue_monthly_members, 0) AS overdue_monthly_members,
       COALESCE(m.total_approved_share_etb, 0) AS total_approved_share_etb,
       COALESCE(m.total_approved_savings_etb, 0) AS total_approved_savings_etb,
       COALESCE(pay.pending_verifications_count, 0) AS pending_verifications_count,
       COALESCE(pay.period_collected_etb, 0) AS period_collected_etb,
       COALESCE(pay.total_approved_etb, 0) AS total_approved_etb
     FROM regional_categories rc
     LEFT JOIN (
       SELECT
         u.region_category_id,
         COUNT(*) AS total_members,
         COUNT(CASE WHEN u.account_status = 'ACTIVE_MEMBER' THEN 1 END) AS active_members,
         COUNT(CASE WHEN mp.initial_share_paid = FALSE THEN 1 END) AS unpaid_initial_share_members,
         COUNT(CASE WHEN mp.initial_share_paid = TRUE AND EXISTS (
           SELECT 1 FROM payments pm
           WHERE pm.user_id = u.id AND pm.billing_period = ?
             AND pm.verification_status != 'REJECTED'
             AND pm.payment_type IN ('MONTHLY_SAVING', 'COMBINED_SHARE_AND_SAVING')
         ) THEN 1 END) AS paid_monthly_members,
         COUNT(CASE WHEN mp.initial_share_paid = TRUE AND u.account_status = 'ACTIVE_MEMBER' AND NOT EXISTS (
           SELECT 1 FROM payments pm
           WHERE pm.user_id = u.id AND pm.billing_period = ?
             AND pm.verification_status != 'REJECTED'
             AND pm.payment_type IN ('MONTHLY_SAVING', 'COMBINED_SHARE_AND_SAVING')
         ) THEN 1 END) AS overdue_monthly_members,
         SUM(mp.approved_share_amount_etb) AS total_approved_share_etb,
         SUM(mp.approved_savings_amount_etb) AS total_approved_savings_etb
       FROM users u
       JOIN member_profiles mp ON u.id = mp.user_id
       WHERE u.role = 'MEMBER'
       GROUP BY u.region_category_id
     ) m ON m.region_category_id = rc.id
     LEFT JOIN (
       SELECT
         p.member_region_id,
         COUNT(CASE WHEN p.verification_status = 'PENDING' THEN 1 END) AS pending_verifications_count,
         SUM(CASE WHEN p.verification_status = 'APPROVED' AND p.billing_period = ? THEN p.amount_paid_etb ELSE 0 END) AS period_collected_etb,
         SUM(CASE WHEN p.verification_status = 'APPROVED' THEN p.amount_paid_etb ELSE 0 END) AS total_approved_etb
       FROM payments p
       GROUP BY p.member_region_id
     ) pay ON pay.member_region_id = rc.id
     WHERE rc.is_active = TRUE
     ORDER BY rc.display_order ASC`,
    [billingPeriod, billingPeriod, billingPeriod]
  );
  return rows;
}

module.exports = {
  findNonRejectedByBankRef,
  createPayment,
  findById,
  findByIdForUpdate,
  listPayments,
  getMemberMonthlyStatus,
  getRegionalSummary,
};
