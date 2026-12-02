const express = require('express');
const publicController = require('../../controllers/public.controller');
const { validateBody } = require('../../middlewares/validate.middleware');
const { contactSchema } = require('../../validators/schemas');

const router = express.Router();

/**
 * @openapi
 * /api/v1/public/bootstrap:
 *   get:
 *     tags: [Public]
 *     summary: Get bilingual cooperative config, 15 regional categories, partner banks, and public stats
 *     parameters:
 *       - in: query
 *         name: lang
 *         schema:
 *           type: string
 *           enum: [am, en]
 *     responses:
 *       200:
 *         description: Bootstrap payload
 */
router.get('/bootstrap', publicController.getBootstrap);

/**
 * @openapi
 * /api/v1/public/contact:
 *   post:
 *     tags: [Public]
 *     summary: Submit a Contact Us inquiry
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName, phone, subject, message]
 *             properties:
 *               fullName: { type: string, example: "Abebe Kebede" }
 *               phone: { type: string, example: "+251911234567" }
 *               email: { type: string, example: "abebe@email.com" }
 *               regionCategoryId: { type: integer, minimum: 1, maximum: 15, example: 1 }
 *               subject: { type: string, example: "Membership Question" }
 *               message: { type: string, example: "How do I link my Telegram bot account?" }
 *     responses:
 *       201:
 *         description: Inquiry stored successfully
 */
router.post('/contact', validateBody(contactSchema), publicController.submitContactInquiry);

module.exports = router;
