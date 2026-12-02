const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');
const env = require('./env');

const routesGlob = `${path.resolve(__dirname, '../routes/v1').replace(/\\/g, '/')}/*.js`;
const appPath = path.resolve(__dirname, '../app.js').replace(/\\/g, '/');

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'MUDAY SAVING AND CREDIT COOPERATIVE — REST API v1',
      version: '1.0.0',
      description:
        'Multilingual (Amharic / English) cooperative portal REST API with 15-category regional member classification, share & monthly savings receipt verification, and multi-channel notifications (SMS, Email, Telegram).',
    },
    servers: [
      {
        url: env.apiBaseUrl,
        description: 'Muday SACCO API Server',
      },
    ],
    tags: [
      { name: 'System', description: 'Health check and service readiness' },
      { name: 'Public', description: 'Bilingual bootstrap data and Contact Us inquiries' },
      { name: 'Auth', description: 'Member registration (15 Regions), JWT sign-in, OTP password reset, Telegram link' },
      { name: 'Member', description: 'Member dashboard and profile preferences' },
      { name: 'Payments', description: 'Share purchase & monthly savings receipt uploads, history, and PDF vouchers' },
      { name: 'Admin', description: '15-region analytics, receipt verification, member directory, compliance, notifications & settings' },
      { name: 'Telegram', description: 'Telegram Bot webhook integration' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        StandardEnvelope: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            timestamp: { type: 'string', format: 'date-time' },
            locale: { type: 'string', enum: ['am', 'en'] },
            message: {
              type: 'object',
              properties: {
                am: { type: 'string' },
                en: { type: 'string' },
              },
            },
            data: { type: 'object' },
          },
        },
      },
    },
  },
  apis: [routesGlob, appPath],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
