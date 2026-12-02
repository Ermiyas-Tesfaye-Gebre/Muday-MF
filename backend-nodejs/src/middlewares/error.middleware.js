const multer = require('multer');
const env = require('../config/env');
const { AppError } = require('../utils/errors');
const logger = require('../utils/logger');

function errorHandler(err, req, res, next) {
  const locale = req.locale || 'am';

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(422).json({
        success: false,
        timestamp: new Date().toISOString(),
        locale,
        code: 'FILE_TOO_LARGE',
        message: {
          am: `የደረሰኝ ፋይሉ መጠን ከ${env.upload.maxSizeMb} MB መብለጥ የለበትም።`,
          en: `Receipt file size must not exceed ${env.upload.maxSizeMb} MB.`,
        },
      });
    }
    return res.status(400).json({
      success: false,
      timestamp: new Date().toISOString(),
      locale,
      code: 'UPLOAD_ERROR',
      message: {
        am: `ፋይል መጫን አልተቻለም: ${err.message}`,
        en: `File upload failed: ${err.message}`,
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      timestamp: new Date().toISOString(),
      locale,
      code: err.code,
      message: err.messageBilingual,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      timestamp: new Date().toISOString(),
      locale,
      code: 'DUPLICATE_ENTRY',
      message: {
        am: 'ተመሳሳይ መረጃ አስቀድሞ ተመዝግቧል።',
        en: 'A record with this unique identifier already exists.',
      },
    });
  }

  logger.error('Unhandled backend error', {
    path: req.originalUrl,
    method: req.method,
    error: err?.message,
    stack: env.nodeEnv !== 'production' ? err?.stack : undefined,
  });

  return res.status(500).json({
    success: false,
    timestamp: new Date().toISOString(),
    locale,
    code: 'INTERNAL_SERVER_ERROR',
    message: {
      am: 'ያልተጠበቀ የሲስተም ስህተት ተፈጥሯል። እባክዎ ቆይተው ይሞክሩ።',
      en: 'An unexpected server error occurred. Please try again later.',
    },
  });
}

function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    timestamp: new Date().toISOString(),
    locale: req.locale || 'am',
    code: 'ROUTE_NOT_FOUND',
    message: {
      am: `የተጠየቀው አድራሻ (${req.originalUrl}) አልተገኘም።`,
      en: `Endpoint ${req.originalUrl} not found.`,
    },
  });
}

module.exports = { errorHandler, notFoundHandler };
