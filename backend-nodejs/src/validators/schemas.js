const { z } = require('zod');

const registerSchema = z.object({
  firstNameEn: z.string().trim().min(2, 'First name is required').max(60),
  fatherNameEn: z.string().trim().min(2, "Father's name is required").max(60),
  grandfatherNameEn: z.string().trim().min(2, "Grandfather's name is required").max(60),
  fullNameAm: z.string().trim().max(180).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional().default('MALE'),
  phoneNumber: z
    .string()
    .trim()
    .min(9, 'Valid phone number is required')
    .max(24),
  email: z.string().trim().email('Valid email address is required').max(160),
  telegramUsername: z.string().trim().max(80).optional().nullable(),
  nationalKebeleId: z.string().trim().min(3, 'National or Kebele ID is required').max(64),
  regionCategoryId: z.coerce
    .number()
    .int()
    .min(1, 'Please select one of the 15 regional categories')
    .max(15, 'Please select one of the 15 regional categories'),
  subCityOrZone: z.string().trim().min(2, 'Sub-city or Zone is required').max(120),
  woredaKebele: z.string().trim().max(120).optional().nullable(),
  residentialAddress: z.string().trim().max(255).optional().nullable(),
  subscribedShareCount: z.coerce.number().int().min(1).max(100000).optional(),
  monthlySavingCommitmentEtb: z.coerce.number().positive().max(10000000).optional(),
  preferredLanguage: z.enum(['am', 'en']).optional().default('am'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Phone, email, or Member ID is required'),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3),
  channel: z.enum(['EMAIL', 'SMS', 'TELEGRAM']).optional().default('EMAIL'),
});

const resetPasswordSchema = z.object({
  identifier: z.string().trim().min(3),
  otp: z.string().trim().length(6, '6-digit OTP code is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(9).max(32),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  regionCategoryId: z.coerce.number().int().min(1).max(15).optional().nullable(),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(4000),
});

const submitPaymentSchema = z.object({
  paymentType: z.enum(['INITIAL_SHARE', 'ADDITIONAL_SHARE', 'MONTHLY_SAVING', 'COMBINED_SHARE_AND_SAVING']),
  billingPeriod: z.string().regex(/^\d{4}-\d{2}$/, 'Billing period must be YYYY-MM'),
  amountPaidEtb: z.coerce.number().positive('Amount must be greater than 0'),
  shareComponentEtb: z.coerce.number().min(0).optional(),
  savingComponentEtb: z.coerce.number().min(0).optional(),
  paymentDate: z.string().min(8, 'Payment date is required'),
  paymentLocationCity: z.string().trim().min(2, 'Payment location is required').max(140),
  bankId: z.coerce.number().int().positive('Partner bank is required'),
  bankBranchName: z.string().trim().min(2, 'Bank branch name is required').max(160),
  bankReferenceNo: z.string().trim().min(3, 'Bank transaction reference number is required').max(100),
  memberNote: z.string().trim().max(500).optional().nullable(),
  resubmittedFromPaymentId: z.coerce.number().int().positive().optional().nullable(),
});

const verifyPaymentSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  adminReviewNote: z.string().trim().max(500).optional().nullable(),
});

const sendNotificationsSchema = z.object({
  memberIds: z.array(z.coerce.number().int().positive()).min(1),
  regionCategoryId: z.coerce.number().int().min(1).max(15).optional().nullable(),
  obligationType: z.enum([
    'UNPAID_INITIAL_SHARE',
    'OVERDUE_MONTHLY_SAVING',
    'RECEIPT_APPROVED',
    'RECEIPT_REJECTED',
    'GENERAL_NOTICE',
  ]),
  billingPeriod: z.string().regex(/^\d{4}-\d{2}$/).optional().nullable(),
  channels: z.array(z.enum(['SMS', 'EMAIL', 'TELEGRAM'])).min(1),
  language: z.enum(['am', 'en', 'bilingual']).optional().default('bilingual'),
  templateCode: z.string().trim().max(64).optional().nullable(),
  customNote: z.string().trim().max(1000).optional(),
  overrideThrottle: z.boolean().optional().default(false),
});

const voiceCallLogSchema = z.object({
  memberId: z.coerce.number().int().positive(),
  obligationType: z.enum([
    'UNPAID_INITIAL_SHARE',
    'OVERDUE_MONTHLY_SAVING',
    'GENERAL_NOTICE',
  ]),
  billingPeriod: z.string().regex(/^\d{4}-\d{2}$/).optional().nullable(),
  callOutcomeNote: z.string().trim().min(3).max(500),
});

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  contactSchema,
  submitPaymentSchema,
  verifyPaymentSchema,
  sendNotificationsSchema,
  voiceCallLogSchema,
};
