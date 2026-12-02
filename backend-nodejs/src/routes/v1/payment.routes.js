const express = require('express');
const paymentController = require('../../controllers/payment.controller');
const { authenticateJwt } = require('../../middlewares/auth.middleware');
const { uploadReceiptMiddleware } = require('../../middlewares/upload.middleware');
const { validateBody } = require('../../middlewares/validate.middleware');
const { submitPaymentSchema } = require('../../validators/schemas');

const router = express.Router();

router.use(authenticateJwt);

/**
 * @openapi
 * /api/v1/payments/submit:
 *   post:
 *     tags: [Payments]
 *     summary: Submit an initial share, additional share, monthly savings, or combined receipt declaration
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [paymentType, billingPeriod, amountPaidEtb, paymentDate, paymentLocationCity, bankId, bankBranchName, bankReferenceNo, receiptFile]
 *             properties:
 *               paymentType: { type: string, enum: [INITIAL_SHARE, ADDITIONAL_SHARE, MONTHLY_SAVING, COMBINED_SHARE_AND_SAVING] }
 *               billingPeriod: { type: string, example: "2026-12" }
 *               amountPaidEtb: { type: number, example: 2500 }
 *               shareComponentEtb: { type: number, example: 0 }
 *               savingComponentEtb: { type: number, example: 2500 }
 *               paymentDate: { type: string, format: date-time }
 *               paymentLocationCity: { type: string, example: "Addis Ababa - Bole" }
 *               bankId: { type: integer, example: 1 }
 *               bankBranchName: { type: string, example: "Bole Medhanialem Branch" }
 *               bankReferenceNo: { type: string, example: "FT26336K81920" }
 *               memberNote: { type: string }
 *               resubmittedFromPaymentId: { type: integer }
 *               receiptFile: { type: string, format: binary }
 *     responses:
 *       201:
 *         description: Payment receipt submitted with PENDING status
 *       409:
 *         description: Duplicate bank transaction reference number
 */
router.post(
  '/submit',
  uploadReceiptMiddleware,
  validateBody(submitPaymentSchema),
  paymentController.submitPayment
);

/**
 * @openapi
 * /api/v1/payments/my-history:
 *   get:
 *     tags: [Payments]
 *     summary: List authenticated member payment submissions and verification statuses
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: type
 *         schema: { type: string, default: ALL }
 *       - in: query
 *         name: status
 *         schema: { type: string, default: ALL }
 *     responses:
 *       200:
 *         description: Paginated personal payment history
 */
router.get('/my-history', paymentController.getMyHistory);

/**
 * @openapi
 * /api/v1/payments/{id}:
 *   get:
 *     tags: [Payments]
 *     summary: Get single payment details (owner or Admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Payment record detail
 */
router.get('/:id', paymentController.getPaymentDetail);

/**
 * @openapi
 * /api/v1/payments/{id}/receipt:
 *   get:
 *     tags: [Payments]
 *     summary: Stream uploaded bank receipt image or PDF (owner or Admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Binary receipt file
 */
router.get('/:id/receipt', paymentController.downloadReceiptFile);

/**
 * @openapi
 * /api/v1/payments/{id}/voucher:
 *   get:
 *     tags: [Payments]
 *     summary: Download official bilingual Muday SACCO PDF voucher for an APPROVED payment
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Official cooperative PDF voucher
 */
router.get('/:id/voucher', paymentController.downloadOfficialVoucher);

module.exports = router;
