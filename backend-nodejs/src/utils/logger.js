const env = require('../config/env');

function formatLog(level, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(Object.keys(meta).length ? { meta } : {}),
  };
  return JSON.stringify(entry);
}

module.exports = {
  info(msg, meta) {
    if (env.nodeEnv !== 'test') console.log(formatLog('INFO', msg, meta));
  },
  warn(msg, meta) {
    console.warn(formatLog('WARN', msg, meta));
  },
  error(msg, meta) {
    console.error(formatLog('ERROR', msg, meta));
  },
};
