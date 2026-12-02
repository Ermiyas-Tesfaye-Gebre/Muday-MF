const env = require('./config/env');
const { testConnection, pool } = require('./config/db');
const app = require('./app');
const { startReminderScheduler, stopReminderScheduler } = require('./jobs/reminder.job');
const logger = require('./utils/logger');

async function bootstrap() {
  try {
    await testConnection();
    logger.info('MySQL 8.0 database connection verified', {
      host: env.db.host,
      database: env.db.database,
    });

    startReminderScheduler();

    const server = app.listen(env.port, () => {
      logger.info(`Muday SACCO REST API listening on http://localhost:${env.port}`, {
        swaggerDocs: `http://localhost:${env.port}/api/docs`,
        env: env.nodeEnv,
      });
    });

    const shutdown = async (signal) => {
      logger.info(`Received ${signal}; shutting down gracefully...`);
      stopReminderScheduler();
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    logger.error('Failed to start Muday SACCO backend', { error: err.message });
    process.exit(1);
  }
}

bootstrap();
