const { OBLIGATION_TYPES } = require('../config/constants');
const userRepo = require('../repositories/user.repo');
const paymentRepo = require('../repositories/payment.repo');
const notificationRepo = require('../repositories/notification.repo');
const referenceRepo = require('../repositories/reference.repo');
const { sanitizeUser } = require('./auth.service');
const { getCurrentBillingPeriod, toEthiopianDate } = require('../utils/ethiopianCalendar');
const { AppError } = require('../utils/errors');

async function getMemberDashboard(userId) {
  const user = await userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'አባሉ አልተገኘም።', 'Member not found.', 'MEMBER_NOT_FOUND');
  }

  const { map: settingsMap } = await referenceRepo.getAllSettings();
  const shareUnitPriceEtb = Number(settingsMap.share_unit_price_etb || 500);
  const minInitialShares = Number(settingsMap.min_initial_shares || 10);

  const currentPeriod = getCurrentBillingPeriod();
  const currentMonthPayment = await paymentRepo.getMemberMonthlyStatus(userId, currentPeriod);
  const recentPayments = await paymentRepo.listPayments({ userId, page: 1, limit: 6 });
  const recentNotifications = await notificationRepo.listNotificationLogs({
    page: 1,
    limit: 5,
    search: user.member_code,
  });

  const targetInitialShareEtb = Number(user.subscribed_share_count || minInitialShares) * shareUnitPriceEtb;
  const remainingInitialShareEtb = Math.max(0, targetInitialShareEtb - Number(user.approved_share_amount_etb || 0));

  return {
    member: sanitizeUser(user),
    financialSummary: {
      shareUnitPriceEtb,
      minInitialShares,
      targetInitialShareEtb,
      remainingInitialShareEtb,
      approvedShareCount: user.approved_share_count,
      approvedShareAmountEtb: Number(user.approved_share_amount_etb || 0),
      approvedSavingsAmountEtb: Number(user.approved_savings_amount_etb || 0),
      monthlySavingCommitmentEtb: Number(user.monthly_saving_commitment_etb || 0),
      currentBillingPeriod: currentPeriod,
      todayEthiopian: toEthiopianDate(new Date()),
      currentMonthStatus: currentMonthPayment
        ? currentMonthPayment.verification_status
        : user.initial_share_paid
        ? 'UNPAID'
        : 'PENDING_INITIAL_SHARE',
      currentMonthPayment,
      pendingObligation: !user.initial_share_paid
        ? OBLIGATION_TYPES.UNPAID_INITIAL_SHARE
        : !currentMonthPayment
        ? OBLIGATION_TYPES.OVERDUE_MONTHLY_SAVING
        : null,
    },
    recentPayments: recentPayments.items,
    recentNotifications: recentNotifications.items,
  };
}

async function updateProfile(userId, payload) {
  const updated = await userRepo.updateProfileAndPreferences(userId, payload);
  return sanitizeUser(updated);
}

module.exports = {
  getMemberDashboard,
  updateProfile,
};
