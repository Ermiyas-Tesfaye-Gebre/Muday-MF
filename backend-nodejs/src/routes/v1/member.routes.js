const express = require('express');
const memberController = require('../../controllers/member.controller');
const { authenticateJwt } = require('../../middlewares/auth.middleware');

const router = express.Router();

router.use(authenticateJwt);

/**
 * @openapi
 * /api/v1/member/dashboard:
 *   get:
 *     tags: [Member]
 *     summary: Get authenticated member dashboard, share & savings balances, and current month compliance
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Member overview dashboard payload
 */
router.get('/dashboard', memberController.getDashboard);

/**
 * @openapi
 * /api/v1/member/profile:
 *   patch:
 *     tags: [Member]
 *     summary: Update member preferences (language, Telegram username, local address)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               preferredLanguage: { type: string, enum: [am, en] }
 *               telegramUsername: { type: string }
 *               subCityOrZone: { type: string }
 *               woredaKebele: { type: string }
 *               residentialAddress: { type: string }
 *     responses:
 *       200:
 *         description: Profile updated
 */
router.patch('/profile', memberController.updateProfile);

module.exports = router;
