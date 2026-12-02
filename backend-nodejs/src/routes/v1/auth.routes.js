const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../../controllers/auth.controller');
const { authenticateJwt } = require('../../middlewares/auth.middleware');
const { validateBody } = require('../../middlewares/validate.middleware');
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('../../validators/schemas');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * @openapi
 * /api/v1/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new cooperative member bound to one of the 15 standardized regional categories
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [firstNameEn, fatherNameEn, grandfatherNameEn, phoneNumber, email, nationalKebeleId, regionCategoryId, subCityOrZone, password]
 *             properties:
 *               firstNameEn: { type: string, example: "Abebe" }
 *               fatherNameEn: { type: string, example: "Kebede" }
 *               grandfatherNameEn: { type: string, example: "Tessema" }
 *               fullNameAm: { type: string, example: "አበበ ከበደ ተሰማ" }
 *               gender: { type: string, enum: [MALE, FEMALE, OTHER] }
 *               phoneNumber: { type: string, example: "+251911998877" }
 *               email: { type: string, example: "newmember@mudaysacco.et" }
 *               telegramUsername: { type: string, example: "@abebe_k" }
 *               nationalKebeleId: { type: string, example: "ET-AA-9001" }
 *               regionCategoryId: { type: integer, minimum: 1, maximum: 15, example: 1 }
 *               subCityOrZone: { type: string, example: "Bole Sub-City" }
 *               woredaKebele: { type: string, example: "Woreda 03" }
 *               subscribedShareCount: { type: integer, example: 10 }
 *               monthlySavingCommitmentEtb: { type: number, example: 1500 }
 *               preferredLanguage: { type: string, enum: [am, en], default: am }
 *               password: { type: string, minLength: 8, example: "Member@12345" }
 *     responses:
 *       201:
 *         description: Member created and JWT issued
 *       409:
 *         description: Duplicate phone, email, or National ID
 *       422:
 *         description: Validation or invalid regional category
 */
router.post('/register', authLimiter, validateBody(registerSchema), authController.register);

/**
 * @openapi
 * /api/v1/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Sign in with phone number, email, or Member ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [identifier, password]
 *             properties:
 *               identifier: { type: string, example: "admin@mudaysacco.et" }
 *               password: { type: string, example: "Admin@12345" }
 *     responses:
 *       200:
 *         description: Authenticated successfully
 *       401:
 *         description: Invalid credentials
 */
router.post('/login', authLimiter, validateBody(loginSchema), authController.login);

/**
 * @openapi
 * /api/v1/auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate JWT access token using HTTP-Only refresh cookie or refreshToken body
 *     responses:
 *       200:
 *         description: New access & refresh tokens issued
 */
router.post('/refresh', authController.refresh);

/**
 * @openapi
 * /api/v1/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke refresh token and clear session cookie
 *     responses:
 *       200:
 *         description: Logged out
 */
router.post('/logout', authController.logout);

/**
 * @openapi
 * /api/v1/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get currently authenticated user profile and regional category
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user profile
 */
router.get('/me', authenticateJwt, authController.me);

/**
 * @openapi
 * /api/v1/auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Request a 6-digit password reset OTP via Email, SMS, or Telegram
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [identifier]
 *             properties:
 *               identifier: { type: string, example: "abebe@mudaysacco.et" }
 *               channel: { type: string, enum: [EMAIL, SMS, TELEGRAM], default: EMAIL }
 *     responses:
 *       200:
 *         description: OTP dispatched if account exists
 */
router.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), authController.forgotPassword);

/**
 * @openapi
 * /api/v1/auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Reset password using a valid 6-digit OTP code
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [identifier, otp, newPassword]
 *             properties:
 *               identifier: { type: string, example: "abebe@mudaysacco.et" }
 *               otp: { type: string, example: "123456" }
 *               newPassword: { type: string, example: "NewPass@12345" }
 *     responses:
 *       200:
 *         description: Password reset completed
 */
router.post('/reset-password', authLimiter, validateBody(resetPasswordSchema), authController.resetPassword);

/**
 * @openapi
 * /api/v1/auth/telegram-link:
 *   post:
 *     tags: [Auth]
 *     summary: Generate a deep-link verification token for @MudaySaccoBot
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Deep-link URL and verification token generated
 */
router.post('/telegram-link', authenticateJwt, authController.generateTelegramLink);

/**
 * @openapi
 * /api/v1/auth/telegram-link/verify:
 *   post:
 *     tags: [Auth]
 *     summary: Verify Telegram deep-link token and bind telegram_chat_id
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [verificationToken]
 *             properties:
 *               verificationToken: { type: string }
 *               chatId: { type: string }
 *               telegramUsername: { type: string }
 *     responses:
 *       200:
 *         description: Telegram account linked
 */
router.post('/telegram-link/verify', authenticateJwt, authController.verifyTelegramLink);

module.exports = router;
