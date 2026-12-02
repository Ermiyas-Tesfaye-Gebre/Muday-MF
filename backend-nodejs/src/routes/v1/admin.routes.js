const express = require('express');
const adminController = require('../../controllers/admin.controller');
const notificationController = require('../../controllers/notification.controller');
const { authenticateJwt } = require('../../middlewares/auth.middleware');
const { requireAdmin, requireSuperAdmin } = require('../../middlewares/rbac.middleware');
const { validateBody } = require('../../middlewares/validate.middleware');
const {
  verifyPaymentSchema,
  sendNotificationsSchema,
  voiceCallLogSchema,
} = require('../../validators/schemas');

const router = express.Router();

router.use(authenticateJwt, requireAdmin);

/**
 * @openapi
 * /api/v1/admin/regions/summary:
 *   get:
 *     tags: [Admin]
 *     summary: Get aggregated KPI metrics across all 15 standardized regional categories
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: billingPeriod
 *         schema: { type: string, example: "2026-12" }
 *     responses:
 *       200:
 *         description: 15-region compliance and collection breakdown
 */
router.get('/regions/summary', adminController.getRegionsSummary);

/**
 * @openapi
 * /api/v1/admin/payments:
 *   get:
 *     tags: [Admin]
 *     summary: Filter and audit submitted payments across all 15 regions, banks, locations, and statuses
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: regionCategoryId
 *         schema: { type: integer, minimum: 1, maximum: 15 }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [ALL, PENDING, APPROVED, REJECTED] }
 *       - in: query
 *         name: paymentType
 *         schema: { type: string }
 *       - in: query
 *         name: bankId
 *         schema: { type: integer }
 *       - in: query
 *         name: billingPeriod
 *         schema: { type: string }
 *       - in: query
 *         name: location
 *         schema: { type: string }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Filtered payment list and totals
 */
router.get('/payments', adminController.listPayments);

/**
 * @openapi
 * /api/v1/admin/payments/{id}:
 *   get:
 *     tags: [Admin]
 *     summary: Get full payment verification record detail
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Payment detail
 */
router.get('/payments/:id', adminController.getPaymentDetail);

/**
 * @openapi
 * /api/v1/admin/payments/{id}/verify:
 *   patch:
 *     tags: [Admin]
 *     summary: Approve or reject a pending payment receipt (atomically credits balances & notifies member)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [action]
 *             properties:
 *               action: { type: string, enum: [APPROVE, REJECT] }
 *               adminReviewNote: { type: string, example: "Verified against CBE statement" }
 *     responses:
 *       200:
 *         description: Payment verified
 */
router.patch('/payments/:id/verify', validateBody(verifyPaymentSchema), adminController.verifyPayment);

/**
 * @openapi
 * /api/v1/admin/members:
 *   get:
 *     tags: [Admin]
 *     summary: List cooperative member directory filterable by the 15 regional categories
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: regionCategoryId
 *         schema: { type: integer }
 *       - in: query
 *         name: accountStatus
 *         schema: { type: string }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Paginated member roster
 */
router.get('/members', adminController.listMembers);

/**
 * @openapi
 * /api/v1/admin/members/export:
 *   get:
 *     tags: [Admin]
 *     summary: Export filtered regional member directory as UTF-8 BOM CSV for Excel
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: CSV file download
 */
router.get('/members/export', adminController.exportMembersCsv);

/**
 * @openapi
 * /api/v1/admin/compliance/unpaid:
 *   get:
 *     tags: [Admin]
 *     summary: List Queue A (unpaid initial share) or Queue B (overdue monthly savings) members by region
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: queue
 *         schema: { type: string, enum: [UNPAID_INITIAL_SHARE, OVERDUE_MONTHLY_SAVING] }
 *       - in: query
 *         name: regionCategoryId
 *         schema: { type: integer }
 *       - in: query
 *         name: billingPeriod
 *         schema: { type: string, example: "2026-12" }
 *     responses:
 *       200:
 *         description: Unpaid / overdue member list
 */
router.get('/compliance/unpaid', adminController.getUnpaidCompliance);

/**
 * @openapi
 * /api/v1/admin/notifications/templates:
 *   get:
 *     tags: [Admin]
 *     summary: List bilingual notification templates
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Template catalog
 */
router.get('/notifications/templates', notificationController.listTemplates);

/**
 * @openapi
 * /api/v1/admin/notifications/logs:
 *   get:
 *     tags: [Admin]
 *     summary: Query multi-channel notification delivery audit logs
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: channel
 *         schema: { type: string, enum: [ALL, SMS, EMAIL, TELEGRAM, VOICE_CALL_LOG] }
 *       - in: query
 *         name: deliveryStatus
 *         schema: { type: string, enum: [ALL, QUEUED, SENT, DELIVERED, FAILED] }
 *       - in: query
 *         name: regionCategoryId
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Paginated notification delivery logs
 */
router.get('/notifications/logs', notificationController.listLogs);

/**
 * @openapi
 * /api/v1/admin/notifications/send:
 *   post:
 *     tags: [Admin]
 *     summary: Dispatch individual or bulk bilingual reminders via SMS, Email, and Telegram
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [memberIds, obligationType, channels]
 *             properties:
 *               memberIds: { type: array, items: { type: integer }, example: [5, 6] }
 *               regionCategoryId: { type: integer }
 *               obligationType: { type: string, enum: [UNPAID_INITIAL_SHARE, OVERDUE_MONTHLY_SAVING, GENERAL_NOTICE] }
 *               billingPeriod: { type: string, example: "2026-12" }
 *               channels: { type: array, items: { type: string, enum: [SMS, EMAIL, TELEGRAM] } }
 *               language: { type: string, enum: [am, en, bilingual], default: bilingual }
 *               templateCode: { type: string }
 *               customNote: { type: string }
 *               overrideThrottle: { type: boolean, default: false }
 *     responses:
 *       200:
 *         description: Batch dispatch summary
 */
router.post('/notifications/send', validateBody(sendNotificationsSchema), notificationController.sendNotifications);

/**
 * @openapi
 * /api/v1/admin/notifications/voice-call:
 *   post:
 *     tags: [Admin]
 *     summary: Log a direct voice phone call follow-up outcome
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [memberId, obligationType, callOutcomeNote]
 *             properties:
 *               memberId: { type: integer }
 *               obligationType: { type: string, enum: [UNPAID_INITIAL_SHARE, OVERDUE_MONTHLY_SAVING, GENERAL_NOTICE] }
 *               billingPeriod: { type: string }
 *               callOutcomeNote: { type: string }
 *     responses:
 *       201:
 *         description: Voice call log created
 */
router.post('/notifications/voice-call', validateBody(voiceCallLogSchema), notificationController.logVoiceCall);

/**
 * @openapi
 * /api/v1/admin/notifications/{id}/retry:
 *   post:
 *     tags: [Admin]
 *     summary: Retry a failed SMS, Email, or Telegram notification log
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Retry result
 */
router.post('/notifications/:id/retry', notificationController.retryLog);

/**
 * @openapi
 * /api/v1/admin/notifications/run-scheduler:
 *   post:
 *     tags: [Admin]
 *     summary: Manually trigger automated delinquency reminder scan (Super Admin only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Scheduler scan executed
 */
router.post('/notifications/run-scheduler', requireSuperAdmin, notificationController.runSchedulerManually);

/**
 * @openapi
 * /api/v1/admin/settings:
 *   get:
 *     tags: [Admin]
 *     summary: Retrieve cooperative settings, partner banks, templates, and regions
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Configuration bundle
 *   patch:
 *     tags: [Admin]
 *     summary: Update system settings (Super Admin only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Settings updated
 */
router.get('/settings', adminController.getSettingsAndConfig);
router.patch('/settings', requireSuperAdmin, adminController.updateSettings);

/**
 * @openapi
 * /api/v1/admin/banks:
 *   post:
 *     tags: [Admin]
 *     summary: Add a new partner bank (Super Admin only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Bank saved
 */
router.post('/banks', requireSuperAdmin, adminController.savePartnerBank);

/**
 * @openapi
 * /api/v1/admin/banks/{id}:
 *   put:
 *     tags: [Admin]
 *     summary: Update a partner bank (Super Admin only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Bank updated
 */
router.put('/banks/:id', requireSuperAdmin, adminController.savePartnerBank);

/**
 * @openapi
 * /api/v1/admin/templates/{id}:
 *   put:
 *     tags: [Admin]
 *     summary: Update a bilingual notification template (Super Admin only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Template updated
 */
router.put('/templates/:id', requireSuperAdmin, adminController.updateNotificationTemplate);

/**
 * @openapi
 * /api/v1/admin/users/{id}:
 *   patch:
 *     tags: [Admin]
 *     summary: Update member role, regional assignment, or account status (Super Admin only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: User account updated
 */
router.patch('/users/:id', requireSuperAdmin, adminController.updateMemberRoleOrStatus);

/**
 * @openapi
 * /api/v1/admin/audit-logs:
 *   get:
 *     tags: [Admin]
 *     summary: List immutable cooperative audit logs
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Audit logs list
 */
router.get('/audit-logs', adminController.listAuditLogs);

/**
 * @openapi
 * /api/v1/admin/inquiries:
 *   get:
 *     tags: [Admin]
 *     summary: List visitor Contact Us inquiries
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Inquiries list
 */
router.get('/inquiries', adminController.listContactInquiries);

/**
 * @openapi
 * /api/v1/admin/inquiries/{id}:
 *   patch:
 *     tags: [Admin]
 *     summary: Update inquiry review status
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Inquiry status updated
 */
router.patch('/inquiries/:id', adminController.updateInquiryStatus);

module.exports = router;
