const paymentRepo = require('../repositories/payment.repo');
const userRepo = require('../repositories/user.repo');
const notificationRepo = require('../repositories/notification.repo');
const referenceRepo = require('../repositories/reference.repo');
const paymentService = require('./payment.service');
const { getCurrentBillingPeriod } = require('../utils/ethiopianCalendar');
const { buildCsvWithBom } = require('../utils/templates');
const { ROLES } = require('../config/constants');
const { AppError } = require('../utils/errors');

function enforceRegionalAdminScope(requestedRegionId, adminUser) {
  if (adminUser.role === ROLES.REGIONAL_ADMIN && adminUser.assigned_region_id) {
    return Number(adminUser.assigned_region_id);
  }
  return requestedRegionId ? Number(requestedRegionId) : null;
}

async function getRegionalSummary(billingPeriod, adminUser) {
  const period = billingPeriod || getCurrentBillingPeriod();
  const regions = await paymentRepo.getRegionalSummary(period);

  const scopedRegions =
    adminUser.role === ROLES.REGIONAL_ADMIN && adminUser.assigned_region_id
      ? regions.filter((r) => Number(r.region_category_id) === Number(adminUser.assigned_region_id))
      : regions;

  const totals = scopedRegions.reduce(
    (acc, r) => {
      acc.totalMembers += Number(r.total_members || 0);
      acc.activeMembers += Number(r.active_members || 0);
      acc.unpaidInitialShareMembers += Number(r.unpaid_initial_share_members || 0);
      acc.paidMonthlyMembers += Number(r.paid_monthly_members || 0);
      acc.overdueMonthlyMembers += Number(r.overdue_monthly_members || 0);
      acc.pendingVerificationsCount += Number(r.pending_verifications_count || 0);
      acc.totalApprovedShareEtb += Number(r.total_approved_share_etb || 0);
      acc.totalApprovedSavingsEtb += Number(r.total_approved_savings_etb || 0);
      acc.periodCollectedEtb += Number(r.period_collected_etb || 0);
      return acc;
    },
    {
      totalMembers: 0,
      activeMembers: 0,
      unpaidInitialShareMembers: 0,
      paidMonthlyMembers: 0,
      overdueMonthlyMembers: 0,
      pendingVerificationsCount: 0,
      totalApprovedShareEtb: 0,
      totalApprovedSavingsEtb: 0,
      periodCollectedEtb: 0,
    }
  );

  return {
    billingPeriod: period,
    totals,
    regions: scopedRegions.map((r) => ({
      regionCategoryId: r.region_category_id,
      categoryCode: r.category_code,
      memberPrefix: r.member_prefix,
      nameEn: r.name_en,
      nameAm: r.name_am,
      jurisdictionType: r.jurisdiction_type,
      capitalHub: r.capital_hub,
      totalMembers: Number(r.total_members),
      activeMembers: Number(r.active_members),
      unpaidInitialShareMembers: Number(r.unpaid_initial_share_members),
      paidMonthlyMembers: Number(r.paid_monthly_members),
      overdueMonthlyMembers: Number(r.overdue_monthly_members),
      pendingVerificationsCount: Number(r.pending_verifications_count),
      totalApprovedShareEtb: Number(r.total_approved_share_etb),
      totalApprovedSavingsEtb: Number(r.total_approved_savings_etb),
      periodCollectedEtb: Number(r.period_collected_etb),
      totalApprovedEtb: Number(r.total_approved_etb),
    })),
  };
}

async function listPayments(filters, adminUser) {
  const effectiveRegionId = enforceRegionalAdminScope(filters.regionCategoryId, adminUser);
  const result = await paymentRepo.listPayments({
    ...filters,
    regionCategoryId: effectiveRegionId,
  });
  return {
    items: result.items.map(paymentService.formatPaymentResponse),
    total: result.total,
    summary: result.summary,
  };
}

async function listMembers(filters, adminUser) {
  const effectiveRegionId = enforceRegionalAdminScope(filters.regionCategoryId, adminUser);
  const result = await userRepo.listMembersDirectory({
    regionCategoryId: effectiveRegionId,
    accountStatus: filters.accountStatus,
    role: filters.role || 'MEMBER',
    search: filters.search,
    page: Number(filters.page || 1),
    limit: Number(filters.limit || 25),
  });
  return result;
}

async function exportMembersCsv(filters, adminUser) {
  const effectiveRegionId = enforceRegionalAdminScope(filters.regionCategoryId, adminUser);
  const result = await userRepo.listMembersDirectory({
    regionCategoryId: effectiveRegionId,
    accountStatus: filters.accountStatus,
    role: 'MEMBER',
    search: filters.search,
    page: 1,
    limit: 5000,
  });

  const headers = [
    'Member Code',
    'Full Name (EN)',
    'Full Name (AM)',
    'Region Code',
    'Region (EN)',
    'Region (AM)',
    'Sub-City / Zone',
    'Phone Number',
    'Email',
    'Telegram Username',
    'Telegram Linked',
    'Account Status',
    'Approved Shares',
    'Approved Share (ETB)',
    'Approved Savings (ETB)',
    'Last Paid Month',
    'Registered At',
  ];

  const rows = result.items.map((m) => [
    m.member_code,
    m.full_name_en,
    m.full_name_am,
    m.region_code,
    m.region_name_en,
    m.region_name_am,
    m.sub_city_or_zone,
    m.phone_number,
    m.email,
    m.telegram_username || '',
    m.telegram_chat_id ? 'YES' : 'NO',
    m.account_status,
    m.approved_share_count,
    Number(m.approved_share_amount_etb).toFixed(2),
    Number(m.approved_savings_amount_etb).toFixed(2),
    m.last_paid_billing_period || '-',
    new Date(m.created_at).toISOString(),
  ]);

  return buildCsvWithBom(headers, rows);
}

async function getUnpaidCompliance(filters, adminUser) {
  const effectiveRegionId = enforceRegionalAdminScope(filters.regionCategoryId, adminUser);
  const period = filters.billingPeriod || getCurrentBillingPeriod();
  return notificationRepo.listUnpaidCompliance({
    queue: filters.queue || 'UNPAID_INITIAL_SHARE',
    regionCategoryId: effectiveRegionId,
    billingPeriod: period,
    minDaysSinceReg: Number(filters.minDaysSinceReg || 0),
    search: filters.search || '',
    page: Number(filters.page || 1),
    limit: Number(filters.limit || 25),
  });
}

async function updateSystemSettings(updates, superAdminId, ipAddress = null) {
  for (const [key, value] of Object.entries(updates)) {
    await referenceRepo.updateSetting(key, value, superAdminId);
  }
  await referenceRepo.writeAuditLog({
    actorUserId: superAdminId,
    actionType: 'SYSTEM_SETTINGS_UPDATED',
    entityType: 'SYSTEM_SETTINGS',
    entityId: 'GLOBAL',
    summaryEn: `Updated system settings: ${Object.keys(updates).join(', ')}`,
    summaryAm: `የሲስተም ቅንብሮች ተዘምነዋል: ${Object.keys(updates).join(', ')}`,
    metadata: updates,
    ipAddress,
  });
  return referenceRepo.getAllSettings();
}

async function updateMemberAdminAssignment(targetUserId, payload, superAdminId, ipAddress = null) {
  const existing = await userRepo.findById(targetUserId);
  if (!existing) {
    throw new AppError(404, 'ተጠቃሚው አልተገኘም።', 'User not found.', 'USER_NOT_FOUND');
  }
  const updated = await userRepo.updateUserRoleOrRegion(targetUserId, payload);
  await referenceRepo.writeAuditLog({
    actorUserId: superAdminId,
    actionType: 'ADMIN_USER_UPDATED',
    entityType: 'USER',
    entityId: targetUserId,
    summaryEn: `Updated role/region/status for ${existing.member_code}`,
    summaryAm: `የአባል ${existing.member_code} ሚና/ክልል/ሁኔታ ተዘምኗል`,
    metadata: payload,
    ipAddress,
  });
  return updated;
}

module.exports = {
  getRegionalSummary,
  listPayments,
  listMembers,
  exportMembersCsv,
  getUnpaidCompliance,
  updateSystemSettings,
  updateMemberAdminAssignment,
};
