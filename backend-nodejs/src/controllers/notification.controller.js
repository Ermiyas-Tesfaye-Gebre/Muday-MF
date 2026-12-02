const notificationService = require('../services/notification.service');
const notificationRepo = require('../repositories/notification.repo');
const { sendSuccess } = require('../utils/response');

async function sendNotifications(req, res, next) {
  try {
    const result = await notificationService.sendMemberNotifications({
      ...req.body,
      triggeredByAdminId: req.user.id,
      triggeredByRole: req.user.role,
    });

    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: `${result.dispatchedCount} ማሳወቂያዎች በተሳካ ሁኔታ ተልከዋል።`,
        en: `Dispatched ${result.dispatchedCount} reminder notifications.`,
      },
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function logVoiceCall(req, res, next) {
  try {
    const log = await notificationService.logVoiceCall({
      ...req.body,
      adminUser: req.user,
    });
    return sendSuccess(res, {
      statusCode: 201,
      locale: req.locale,
      message: {
        am: 'የስልክ ጥሪ መረጃ ተመዝግቧል።',
        en: 'Voice call follow-up outcome logged.',
      },
      data: log,
    });
  } catch (err) {
    next(err);
  }
}

async function listLogs(req, res, next) {
  try {
    const result = await notificationRepo.listNotificationLogs({
      channel: req.query.channel,
      deliveryStatus: req.query.deliveryStatus,
      regionCategoryId: req.query.regionCategoryId,
      search: req.query.search,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 30),
    });
    return sendSuccess(res, {
      locale: req.locale,
      data: result.items,
      meta: {
        total: result.total,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 30),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listTemplates(req, res, next) {
  try {
    const templates = await notificationRepo.listTemplates();
    return sendSuccess(res, { locale: req.locale, data: templates });
  } catch (err) {
    next(err);
  }
}

async function retryLog(req, res, next) {
  try {
    const updated = await notificationService.retryFailedLog(Number(req.params.id), req.user);
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'ማሳወቂያውን በድጋሚ የመላክ ሙከራ ተጠናቋል።',
        en: 'Notification retry completed.',
      },
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function runSchedulerManually(req, res, next) {
  try {
    const result = await notificationService.runScheduledDelinquencyReminders();
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'በራስ-ሰር የማስታወሻ ስካን ተጠናቋል።',
        en: 'Automated delinquency reminder scan completed.',
      },
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  sendNotifications,
  logVoiceCall,
  listLogs,
  listTemplates,
  retryLog,
  runSchedulerManually,
};
