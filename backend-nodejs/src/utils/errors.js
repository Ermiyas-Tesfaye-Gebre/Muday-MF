class AppError extends Error {
  constructor(statusCode, messageAm, messageEn, code = 'APP_ERROR', details = null) {
    super(messageEn || messageAm);
    this.statusCode = statusCode;
    this.messageBilingual = {
      am: messageAm,
      en: messageEn,
    };
    this.code = code;
    this.details = details;
  }
}

module.exports = { AppError };
