const express = require('express');
const authService = require('../../services/auth.service');
const telegramAdapter = require('../../adapters/telegram.adapter');
const logger = require('../../utils/logger');

const router = express.Router();

/**
 * @openapi
 * /api/v1/telegram/webhook:
 *   post:
 *     tags: [Telegram]
 *     summary: Official Telegram Bot Webhook endpoint for /start <verificationToken> deep linking
 *     responses:
 *       200:
 *         description: Webhook processed
 */
router.post('/webhook', async (req, res) => {
  try {
    const message = req.body?.message;
    const text = String(message?.text || '').trim();
    const chatId = message?.chat?.id;
    const username = message?.from?.username ? `@${message.from.username}` : null;

    if (chatId && text.startsWith('/start ')) {
      const token = text.replace('/start ', '').trim();
      try {
        const user = await authService.verifyTelegramLink({
          verificationToken: token,
          chatId: String(chatId),
          telegramUsername: username,
        });

        await telegramAdapter.sendTelegramMessage({
          chatId: String(chatId),
          text:
            `እንኳን ደህና መጡ ${user.profile.fullNameAm}! የሙዳይ ብድር እና ቁጠባ (${user.memberCode}) ቴሌግራም ማሳወቂያ ተገናኝቷል።\n\n` +
            `Welcome ${user.profile.fullNameEn}! Your Muday SACCO account (${user.memberCode}) is now linked for instant Telegram notifications.`,
        });
      } catch (err) {
        logger.warn('Telegram /start webhook token invalid', { token, error: err.message });
      }
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    logger.error('Telegram webhook error', { error: err.message });
    res.status(200).json({ ok: true });
  }
});

module.exports = router;
