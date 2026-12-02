const adminService = require('../services/admin.service');
const paymentService = require('../services/payment.service');
const referenceRepo = require('../repositories/reference.repo');
const notificationRepo = require('../repositories/notification.repo');
const { sendSuccess } = require('../utils/response');

async function getRegionsSummary(req, res, next) {
  try {
    const data = await adminService.getRegionalSummary(req.query.billingPeriod, req.user);
    return sendSuccess(res, { locale: req.locale, data });
  } catch (err) {
    next(err);
  }
}

async function listPayments(req, res, next) {
  try {
    const result = await adminService.listPayments(
      {
        regionCategoryId: req.query.regionCategoryId,
        regionCode: req.query.regionCode,
        status: req.query.status,
        paymentType: req.query.paymentType,
        bankId: req.query.bankId,
        billingPeriod: req.query.billingPeriod,
        location: req.query.location,
        search: req.query.search,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 25),
      },
      req.user
    );

    return sendSuccess(res, {
      locale: req.locale,
      data: result.items,
      meta: {
        total: result.total,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 25),
        summary: result.summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getPaymentDetail(req, res, next) {
  try {
    const payment = await paymentService.getAuthorizedPayment(req.params.id, req.user);
    return sendSuccess(res, {
      locale: req.locale,
      data: paymentService.formatPaymentResponse(payment),
    });
  } catch (err) {
    next(err);
  }
}

async function verifyPayment(req, res, next) {
  try {
    const updated = await paymentService.verifyPayment({
      paymentId: req.params.id,
      adminUser: req.user,
      action: req.body.action,
      adminReviewNote: req.body.adminReviewNote,
      ipAddress: req.ip,
    });
    const isApproved = updated.verificationStatus === 'APPROVED';

    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: isApproved
          ? `የክፍያ ደረሰኝ ${updated.paymentTrackingNo} ጸድቋል። የአባሉ ሂሳብ ተዘምኗል።`
          : `የክፍያ ደረሰኝ ${updated.paymentTrackingNo} ውድቅ ተደርጓል።`,
        en: isApproved
          ? `Payment ${updated.paymentTrackingNo} approved and member balance updated.`
          : `Payment ${updated.paymentTrackingNo} rejected and member notified.`,
      },
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function listMembers(req, res, next) {
  try {
    const result = await adminService.listMembers(req.query, req.user);
    return sendSuccess(res, {
      locale: req.locale,
      data: result.items,
      meta: {
        total: result.total,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 25),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function exportMembersCsv(req, res, next) {
  try {
    const csv = await adminService.exportMembersCsv(req.query, req.user);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="muday_sacco_members.csv"');
    return res.send(csv);
  } catch (err) {
    next(err);
  }
}

async function getUnpaidCompliance(req, res, next) {
  try {
    const result = await adminService.getUnpaidCompliance(req.query, req.user);
    return sendSuccess(res, {
      locale: req.locale,
      data: result.items,
      meta: {
        total: result.total,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 25),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getSettingsAndConfig(req, res, next) {
  try {
    const [settings, banks, templates, regions] = await Promise.all([
      referenceRepo.getAllSettings(),
      referenceRepo.getPartnerBanks(true),
      notificationRepo.listTemplates(),
      referenceRepo.getActiveRegions(),
    ]);
    return sendSuccess(res, {
      locale: req.locale,
      data: {
        settings: settings.list,
        settingsMap: settings.map,
        partnerBanks: banks,
        templates,
        regions,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const result = await adminService.updateSystemSettings(req.body, req.user.id, req.ip);
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'የሲስተም ቅንብሮች በተሳካ ሁኔታ ተዘምነዋል።',
        en: 'System settings updated successfully.',
      },
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function savePartnerBank(req, res, next) {
  try {
    const bank = await referenceRepo.createOrUpdateBank({
      id: req.params.id ? Number(req.params.id) : null,
      ...req.body,
    });
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'የአጋር ባንክ መረጃ ተቀምጧል።',
        en: 'Partner bank configuration saved.',
      },
      data: bank,
    });
  } catch (err) {
    next(err);
  }
}

async function updateNotificationTemplate(req, res, next) {
  try {
    const updated = await notificationRepo.updateTemplate(Number(req.params.id), req.body);
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'የማሳወቂያ ቅጽ ተዘምኗል።',
        en: 'Notification template updated.',
      },
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function updateMemberRoleOrStatus(req, res, next) {
  try {
    const updated = await adminService.updateMemberAdminAssignment(
      Number(req.params.id),
      req.body,
      req.user.id,
      req.ip
    );
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'የተጠቃሚ መለያ መረጃ ተዘምኗል።',
        en: 'User account updated successfully.',
      },
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const result = await referenceRepo.listAuditLogs({
      actionType: req.query.actionType,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 30),
    });
    return sendSuccess(res, {
      locale: req.locale,
      data: result.items,
      meta: { total: result.total },
    });
  } catch (err) {
    next(err);
  }
}

async function listContactInquiries(req, res, next) {
  try {
    const result = await referenceRepo.listContactInquiries({
      status: req.query.status,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 20),
    });
    return sendSuccess(res, {
      locale: req.locale,
      data: result.items,
      meta: { total: result.total },
    });
  } catch (err) {
    next(err);
  }
}

async function updateInquiryStatus(req, res, next) {
  try {
    await referenceRepo.updateContactInquiryStatus(
      Number(req.params.id),
      req.body.status,
      req.body.adminNote
    );
    return sendSuccess(res, {
      locale: req.locale,
      message: { am: 'የጥያቄ ሁኔታ ተዘምኗል።', en: 'Inquiry status updated.' },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getRegionsSummary,
  listPayments,
  getPaymentDetail,
  verifyPayment,
  listMembers,
  exportMembersCsv,
  getUnpaidCompliance,
  getSettingsAndConfig,
  updateSettings,
  savePartnerBank,
  updateNotificationTemplate,
  updateMemberRoleOrStatus,
  listAuditLogs,
  listContactInquiries,
  updateInquiryStatus,
};
