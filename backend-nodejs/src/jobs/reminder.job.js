const cron = require('node-cron');
const env = require('../config/env');
const notificationService = require('../services/notification.service');
const logger = require('../utils/logger');

let scheduledTask = null;

function startReminderScheduler() {
  if (!env.scheduler.enabled) {
    logger.info('Reminder scheduler disabled via ENABLE_SCHEDULER=false');
    return;
  }

  if (!cron.validate(env.scheduler.cronExpression)) {
    logger.warn('Invalid REMINDER_CRON_EXPRESSION; scheduler not started', {
      expression: env.scheduler.cronExpression,
    });
    return;
  }

  scheduledTask = cron.schedule(
    env.scheduler.cronExpression,
    async () => {
      try {
        await notificationService.runScheduledDelinquencyReminders();
      } catch (err) {
        logger.error('Scheduled reminder job failed', { error: err.message });
      }
    },
    { timezone: 'Africa/Addis_Ababa' }
  );

  logger.info('Automated delinquency reminder scheduler started', {
    cronExpression: env.scheduler.cronExpression,
    timezone: 'Africa/Addis_Ababa',
  });
}

function stopReminderScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  startReminderScheduler,
  stopReminderScheduler,
};
