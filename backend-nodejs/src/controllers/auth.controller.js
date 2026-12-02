const env = require('../config/env');
const authService = require('../services/auth.service');
const { sendSuccess } = require('../utils/response');

const REFRESH_COOKIE_NAME = 'muday_refresh_token';

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: env.jwt.refreshExpiresDays * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
}

async function register(req, res, next) {
  try {
    const result = await authService.registerMember(req.body, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    setRefreshCookie(res, result.refreshToken);

    return sendSuccess(res, {
      statusCode: 201,
      locale: req.locale,
      message: {
        am: `እንኳን ደህና መጡ! የአባልነት መለያዎ (${result.user.memberCode}) ተፈጥሯል።`,
        en: `Welcome! Your cooperative member account (${result.user.memberCode}) has been created.`,
      },
      data: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login({
      identifier: req.body.identifier,
      password: req.body.password,
      userAgent: req.headers['user-agent'],
    });
    setRefreshCookie(res, result.refreshToken);

    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'በተሳካ ሁኔታ ገብተዋል።',
        en: 'Signed in successfully.',
      },
      data: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    const result = await authService.refreshSession(rawToken, req.headers['user-agent']);
    setRefreshCookie(res, result.refreshToken);

    return sendSuccess(res, {
      locale: req.locale,
      data: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    await authService.logout(rawToken);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });

    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'በተሳካ ሁኔታ ወጥተዋል።',
        en: 'Signed out successfully.',
      },
    });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  return sendSuccess(res, {
    locale: req.locale,
    data: { user: authService.sanitizeUser(req.user) },
  });
}

async function forgotPassword(req, res, next) {
  try {
    const result = await authService.requestPasswordOtp(req.body);
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'መለያው ካለ ባለ 6 አሃዝ የማረጋገጫ ኮድ (OTP) ተልኳል።',
        en: 'If the account exists, a 6-digit verification OTP has been dispatched.',
      },
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    await authService.resetPasswordWithOtp(req.body);
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል። አሁን መግባት ይችላሉ።',
        en: 'Your password has been reset successfully. You may now sign in.',
      },
    });
  } catch (err) {
    next(err);
  }
}

async function generateTelegramLink(req, res, next) {
  try {
    const linkData = await authService.createTelegramDeepLink(req.user.id);
    return sendSuccess(res, {
      locale: req.locale,
      data: linkData,
    });
  } catch (err) {
    next(err);
  }
}

async function verifyTelegramLink(req, res, next) {
  try {
    const user = await authService.verifyTelegramLink({
      verificationToken: req.body.verificationToken,
      chatId: req.body.chatId,
      telegramUsername: req.body.telegramUsername,
    });
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'ቴሌግራም አካውንትዎ በተሳካ ሁኔታ ተገናኝቷል።',
        en: 'Your Telegram account has been linked successfully.',
      },
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
  forgotPassword,
  resetPassword,
  generateTelegramLink,
  verifyTelegramLink,
};
