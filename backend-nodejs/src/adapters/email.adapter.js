const nodemailer = require('nodemailer');
const env = require('../config/env');
const logger = require('../utils/logger');

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  cachedTransporter = nodemailer.createTransport({
    host: env.notifications.smtp.host,
    port: env.notifications.smtp.port,
    secure: env.notifications.smtp.secure,
    auth: env.notifications.smtp.user
      ? {
          user: env.notifications.smtp.user,
          pass: env.notifications.smtp.pass,
        }
      : undefined,
  });
  return cachedTransporter;
}

/**
 * Transactional Email Adapter (Nodemailer SMTP in live mode, audit simulation in sandbox).
 */
async function sendEmail({ to, subject, text, html }) {
  const isLiveConfigured = Boolean(env.notifications.smtp.host && env.notifications.smtp.user);
  const shouldUseLive =
    env.notifications.mode === 'live' || (env.notifications.mode === 'auto' && isLiveConfigured);

  if (!shouldUseLive) {
    const simulatedId = `EMAIL-SANDBOX-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    logger.info('Email dispatched in sandbox mode', { to, subject, simulatedId });
    return {
      status: 'SENT',
      providerMessageId: simulatedId,
      mode: 'sandbox',
      error: null,
    };
  }

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: `"${env.notifications.smtp.fromName}" <${env.notifications.smtp.fromEmail}>`,
      to,
      subject,
      text,
      html: html || `<pre style="font-family:sans-serif;white-space:pre-wrap;">${text}</pre>`,
    });

    return {
      status: 'SENT',
      providerMessageId: info.messageId || `EMAIL-LIVE-${Date.now()}`,
      mode: 'live',
      error: null,
    };
  } catch (err) {
    return {
      status: 'FAILED',
      providerMessageId: null,
      mode: 'live',
      error: err.message,
    };
  }
}

module.exports = { sendEmail };
