const env = require('../config/env');
const logger = require('../utils/logger');

/**
 * SMS / Telecom Gateway Adapter (supports AfroMessage / Ethio Telecom HTTP API or sandbox audit mode).
 */
async function sendSms({ to, message, meta = {} }) {
  const isLiveConfigured = Boolean(env.notifications.sms.providerUrl && env.notifications.sms.apiKey);
  const shouldUseLive =
    env.notifications.mode === 'live' || (env.notifications.mode === 'auto' && isLiveConfigured);

  if (!shouldUseLive) {
    const simulatedId = `SMS-SANDBOX-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    logger.info('SMS dispatched in sandbox mode', { to, simulatedId, meta });
    return {
      status: 'SENT',
      providerMessageId: simulatedId,
      mode: 'sandbox',
      error: null,
    };
  }

  try {
    const response = await fetch(env.notifications.sms.providerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.notifications.sms.apiKey}`,
      },
      body: JSON.stringify({
        sender: env.notifications.sms.senderId,
        to,
        message,
        ...meta,
      }),
    });

    const rawText = await response.text();
    let parsed = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { rawText };
    }

    if (!response.ok) {
      return {
        status: 'FAILED',
        providerMessageId: null,
        mode: 'live',
        error: `HTTP ${response.status}: ${parsed.message || rawText.slice(0, 240)}`,
      };
    }

    return {
      status: 'SENT',
      providerMessageId: parsed.messageId || parsed.id || `SMS-LIVE-${Date.now()}`,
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

module.exports = { sendSms };
