const { SUPPORTED_LANGUAGES } = require('../config/constants');

function localeMiddleware(req, res, next) {
  const queryLang = String(req.query.lang || '').toLowerCase();
  const headerLang = String(req.headers['accept-language'] || '').toLowerCase();

  let locale = 'am';
  if (SUPPORTED_LANGUAGES.includes(queryLang)) {
    locale = queryLang;
  } else if (headerLang.startsWith('en')) {
    locale = 'en';
  } else if (headerLang.startsWith('am')) {
    locale = 'am';
  }

  req.locale = locale;
  next();
}

module.exports = { localeMiddleware };
