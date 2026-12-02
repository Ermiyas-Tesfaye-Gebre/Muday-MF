const env = require('../config/env');
const logger = require('../utils/logger');

/**
 * Telegram Bot Gateway Adapter (api.telegram.org in live mode, audit simulation in sandbox).
 */
async function sendTelegramMessage({ chatId, text }) {
  if (!chatId) {
    return {
      status: 'FAILED',
      providerMessageId: null,
      mode: 'skipped',
      error: 'No verified telegram_chat_id linked for member',
    };
  }

  const isLiveConfigured = Boolean(env.notifications.telegram.botToken);
  const shouldUseLive =
    env.notifications.mode === 'live' || (env.notifications.mode === 'auto' && isLiveConfigured);

  if (!shouldUseLive) {
    const simulatedId = `TG-SANDBOX-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    logger.info('Telegram message dispatched in sandbox mode', { chatId, simulatedId });
    return {
      status: 'SENT',
      providerMessageId: simulatedId,
      mode: 'sandbox',
      error: null,
    };
  }

  try {
    const url = `https://api.telegram.org/bot${env.notifications.telegram.botToken}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      return {
        status: 'FAILED',
        providerMessageId: null,
        mode: 'live',
        error: data.description || `Telegram HTTP ${response.status}`,
      };
    }

    return {
      status: 'DELIVERED',
      providerMessageId: String(data.result?.message_id || `TG-LIVE-${Date.now()}`),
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

function buildTelegramDeepLink(verificationToken) {
  return `https://t.me/${env.notifications.telegram.botUsername}?start=${verificationToken}`;
}

module.exports = {
  sendTelegramMessage,
  buildTelegramDeepLink,
};
