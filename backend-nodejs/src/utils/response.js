function sendSuccess(res, { statusCode = 200, message = null, data = null, meta = null, locale = 'am' }) {
  const payload = {
    success: true,
    timestamp: new Date().toISOString(),
    locale,
  };

  if (message) {
    payload.message = typeof message === 'string' ? { am: message, en: message } : message;
  }
  if (data !== undefined && data !== null) {
    payload.data = data;
  }
  if (meta) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
}

module.exports = { sendSuccess };
