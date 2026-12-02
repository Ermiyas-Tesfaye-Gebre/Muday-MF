require('dotenv').config();

const toInt = (val, fallback) => {
  const parsed = parseInt(val, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const toBool = (val, fallback) => {
  if (val === undefined || val === null || val === '') return fallback;
  return String(val).toLowerCase() === 'true';
};

module.exports = {
  port: toInt(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appName: process.env.APP_NAME || 'MUDAY SAVING AND CREDIT COOPERATIVE',
  portalBaseUrl: process.env.PORTAL_BASE_URL || 'http://localhost:5173',
  apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:5000',

  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: toInt(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? 'Ermi12345',
    database: process.env.DB_NAME || 'muday_sacco',
    connectionLimit: toInt(process.env.DB_POOL_LIMIT, 15),
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'muday_sacco_dev_access_secret_change_in_prod_2026',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'muday_sacco_dev_refresh_secret_change_in_prod_2026',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresDays: toInt(process.env.JWT_REFRESH_EXPIRES_DAYS, 7),
  },

  bcryptRounds: toInt(process.env.BCRYPT_ROUNDS, 12),

  upload: {
    dir: process.env.UPLOAD_DIR || 'uploads/receipts',
    maxSizeMb: toInt(process.env.MAX_RECEIPT_SIZE_MB, 10),
  },

  notifications: {
    mode: process.env.NOTIFICATION_MODE || 'auto', // 'auto' | 'live' | 'sandbox'
    sms: {
      providerUrl: process.env.SMS_PROVIDER_URL || '',
      apiKey: process.env.SMS_API_KEY || '',
      senderId: process.env.SMS_SENDER_ID || 'MudaySACCO',
    },
    smtp: {
      host: process.env.SMTP_HOST || '',
      port: toInt(process.env.SMTP_PORT, 587),
      secure: toBool(process.env.SMTP_SECURE, false),
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
      fromEmail: process.env.SMTP_FROM_EMAIL || 'noreply@mudaysacco.et',
      fromName: process.env.SMTP_FROM_NAME || 'MUDAY SAVING AND CREDIT COOPERATIVE',
    },
    telegram: {
      botToken: process.env.TELEGRAM_BOT_TOKEN || '',
      botUsername: process.env.TELEGRAM_BOT_USERNAME || 'MudaySaccoBot',
    },
  },

  scheduler: {
    enabled: toBool(process.env.ENABLE_SCHEDULER, true),
    cronExpression: process.env.REMINDER_CRON_EXPRESSION || '30 8 * * *',
  },
};
