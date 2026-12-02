const { withTransaction } = require('../config/db');
const {
  ACCOUNT_STATUSES,
  ADMIN_ROLES,
  OBLIGATION_TYPES,
  PAYMENT_TYPES,
  VERIFICATION_STATUSES,
} = require('../config/constants');
const paymentRepo = require('../repositories/payment.repo');
const referenceRepo = require('../repositories/reference.repo');
const userRepo = require('../repositories/user.repo');
const storageAdapter = require('../adapters/storage.adapter');
const voucherAdapter = require('../adapters/voucher.adapter');
const notificationService = require('./notification.service');
const { PAYMENT_TYPE_LABELS } = require('../utils/templates');
const { toEthiopianDate } = require('../utils/ethiopianCalendar');
const { AppError } = require('../utils/errors');
const logger = require('../utils/logger');

function computePaymentComponents({ paymentType, amountPaidEtb, shareComponentEtb, savingComponentEtb }) {
  const total = Number(amountPaidEtb);
  if (!Number.isFinite(total) || total <= 0) {
    throw new AppError(422, 'የክፍያ መጠን ከዜሮ በላይ መሆን አለበት።', 'Payment amount must be greater than 0 ETB.', 'INVALID_AMOUNT');
  }

  if (paymentType === PAYMENT_TYPES.INITIAL_SHARE || paymentType === PAYMENT_TYPES.ADDITIONAL_SHARE) {
    return { shareComp: total, saveComp: 0 };
  }
  if (paymentType === PAYMENT_TYPES.MONTHLY_SAVING) {
    return { shareComp: 0, saveComp: total };
  }
  if (paymentType === PAYMENT_TYPES.COMBINED_SHARE_AND_SAVING) {
    const sc = Number(shareComponentEtb || 0);
    const sv = Number(savingComponentEtb || 0);
    if (sc <= 0 || sv <= 0 || Math.abs(sc + sv - total) > 0.01) {
      throw new AppError(
        422,
        'ለጥምር ክፍያ የአክሲዮን እና የቁጠባ ድምር ከጠቅላላ ክፍያው ጋር እኩል መሆን አለበት።',
        'For combined payments, share component + saving component must equal total amount paid.',
        'INVALID_COMBINED_SPLIT'
      );
    }
    return { shareComp: sc, saveComp: sv };
  }
  throw new AppError(422, 'ያልተፈቀደ የክፍያ ዓይነት።', 'Unsupported payment type.', 'INVALID_PAYMENT_TYPE');
}

async function submitPayment({ user, body, file, ipAddress = null }) {
  const { map: settingsMap } = await referenceRepo.getAllSettings();
  const shareUnitPrice = Number(settingsMap.share_unit_price_etb || 500);

  const bank = await referenceRepo.getBankById(Number(body.bankId));
  if (!bank || !bank.is_active) {
    throw new AppError(422, 'እባክዎ ትክክለኛ አጋር ባንክ ይምረጡ።', 'Please select an active partner bank.', 'INVALID_BANK');
  }

  const paymentDate = new Date(body.paymentDate);
  if (Number.isNaN(paymentDate.getTime())) {
    throw new AppError(422, 'እባክዎ ትክክለኛ የክፍያ ቀን ያስገቡ።', 'Please provide a valid payment date.', 'INVALID_DATE');
  }
  // Allow slight 10-minute clock skew between client and server
  if (paymentDate.getTime() > Date.now() + 10 * 60 * 1000) {
    throw new AppError(
      422,
      'የክፍያ ቀን ከዛሬ ቀን መብለጥ አይችልም።',
      'Payment date cannot be in the future.',
      'FUTURE_PAYMENT_DATE'
    );
  }

  const { shareComp, saveComp } = computePaymentComponents({
    paymentType: body.paymentType,
    amountPaidEtb: body.amountPaidEtb,
    shareComponentEtb: body.shareComponentEtb,
    savingComponentEtb: body.savingComponentEtb,
  });

  if (body.resubmittedFromPaymentId) {
    const prev = await paymentRepo.findById(Number(body.resubmittedFromPaymentId));
    if (!prev || prev.user_id !== user.id || prev.verification_status !== VERIFICATION_STATUSES.REJECTED) {
      throw new AppError(
        422,
        'በድጋሚ መላክ የሚቻለው ውድቅ የተደረገ የራስዎን ደረሰኝ ብቻ ነው።',
        'Only your own previously rejected receipt can be resubmitted.',
        'INVALID_RESUBMISSION'
      );
    }
  }

  // Persist uploaded receipt file securely first
  const storedFile = await storageAdapter.saveReceiptFile(file);

  const allocations = [];
  if (shareComp > 0) {
    const shareCategory =
      body.paymentType === PAYMENT_TYPES.INITIAL_SHARE ? 'INITIAL_SHARE' : 'ADDITIONAL_SHARE';
    allocations.push({
      category: shareCategory,
      amountEtb: shareComp,
      shareCount: Math.floor(shareComp / shareUnitPrice),
    });
  }
  if (saveComp > 0) {
    allocations.push({
      category: 'MONTHLY_SAVING',
      amountEtb: saveComp,
      shareCount: 0,
    });
  }

  const bankRefClean = String(body.bankReferenceNo).trim();

  const createdPayment = await withTransaction(async (conn) => {
    const dupRef = await paymentRepo.findNonRejectedByBankRef(bank.id, bankRefClean, conn);
    if (dupRef) {
      throw new AppError(
        409,
        `ይህ የባንክ ማጣቀሻ ቁጥር (${bankRefClean}) አስቀድሞ በመዝገብ (${dupRef.payment_tracking_no}, ሁኔታ: ${dupRef.verification_status}) ገብቷል።`,
        `Duplicate bank reference number (${bankRefClean}) already submitted under ${dupRef.payment_tracking_no} (Status: ${dupRef.verification_status}).`,
        'DUPLICATE_BANK_REFERENCE',
        { existingTrackingNo: dupRef.payment_tracking_no, status: dupRef.verification_status }
      );
    }

    const payment = await paymentRepo.createPayment(
      {
        userId: user.id,
        memberRegionId: user.region_category_id, // BRL-01 & BRL-05: bound to member's 15-category region
        paymentType: body.paymentType,
        billingPeriod: body.billingPeriod,
        amountPaidEtb: Number(body.amountPaidEtb),
        shareComponentEtb: shareComp,
        savingComponentEtb: saveComp,
        paymentDate,
        paymentLocationCity: String(body.paymentLocationCity).trim(),
        bankId: bank.id,
        bankBranchName: String(body.bankBranchName).trim(),
        bankReferenceNo: bankRefClean,
        receiptFilePath: storedFile.relativePath,
        receiptOriginalName: storedFile.originalName,
        receiptMimeType: storedFile.mimeType,
        receiptFileHash: storedFile.sha256Hash,
        memberNote: body.memberNote ? String(body.memberNote).trim() : null,
        resubmittedFromPaymentId: body.resubmittedFromPaymentId ? Number(body.resubmittedFromPaymentId) : null,
      },
      allocations,
      conn
    );

    await referenceRepo.writeAuditLog(
      {
        actorUserId: user.id,
        actionType: 'PAYMENT_RECEIPT_SUBMITTED',
        entityType: 'PAYMENT',
        entityId: payment.id,
        summaryEn: `Member ${user.member_code} (${payment.region_code}) submitted ${payment.payment_tracking_no} for ${payment.amount_paid_etb} ETB at ${bank.bank_code} - ${payment.bank_branch_name}`,
        summaryAm: `አባል ${user.member_code} (${payment.region_name_am}) ${payment.amount_paid_etb} ብር ደረሰኝ (${payment.payment_tracking_no}) አስገብቷል`,
        metadata: {
          paymentType: payment.payment_type,
          bankRef: bankRefClean,
          location: payment.payment_location_city,
        },
        ipAddress,
      },
      conn
    );

    return payment;
  });

  return formatPaymentResponse(createdPayment);
}

function formatPaymentResponse(p) {
  if (!p) return null;
  return {
    id: p.id,
    paymentTrackingNo: p.payment_tracking_no,
    member: {
      userId: p.user_id,
      memberCode: p.member_code,
      fullNameEn: p.full_name_en,
      fullNameAm: p.full_name_am,
      phoneNumber: p.phone_number,
      email: p.email,
      accountStatus: p.account_status,
      telegramLinked: Boolean(p.telegram_chat_id),
    },
    registeredRegionCategory: {
      id: p.member_region_id,
      code: p.region_code,
      nameEn: p.region_name_en,
      nameAm: p.region_name_am,
    },
    paymentType: p.payment_type,
    billingPeriod: p.billing_period,
    amountPaidEtb: Number(p.amount_paid_etb),
    shareComponentEtb: Number(p.share_component_etb),
    savingComponentEtb: Number(p.saving_component_etb),
    paymentDate: p.payment_date,
    paymentDateEthiopian: toEthiopianDate(p.payment_date),
    paymentLocationCity: p.payment_location_city,
    bank: {
      id: p.bank_id,
      code: p.bank_code,
      nameEn: p.bank_name_en,
      nameAm: p.bank_name_am,
      mudayAccountNumber: p.muday_account_number,
    },
    bankBranchName: p.bank_branch_name,
    bankReferenceNo: p.bank_reference_no,
    receipt: {
      originalName: p.receipt_original_name,
      mimeType: p.receipt_mime_type,
      fileUrl: `/api/v1/payments/${p.id}/receipt`,
      voucherUrl:
        p.verification_status === VERIFICATION_STATUSES.APPROVED
          ? `/api/v1/payments/${p.id}/voucher`
          : null,
    },
    memberNote: p.member_note,
    verificationStatus: p.verification_status,
    verifiedAt: p.verified_at,
    verifiedBy: p.verified_by_admin_id
      ? {
          id: p.verified_by_admin_id,
          nameEn: p.verified_by_name_en,
          nameAm: p.verified_by_name_am,
        }
      : null,
    adminReviewNote: p.admin_review_note,
    resubmittedFromPaymentId: p.resubmitted_from_payment_id,
    allocations: p.allocations || [],
    createdAt: p.created_at,
  };
}

async function getMyHistory(userId, filters) {
  const result = await paymentRepo.listPayments({ ...filters, userId });
  return {
    items: result.items.map(formatPaymentResponse),
    total: result.total,
    summary: result.summary,
  };
}

async function getAuthorizedPayment(paymentId, requester) {
  const payment = await paymentRepo.findById(Number(paymentId));
  if (!payment) {
    throw new AppError(404, 'የክፍያ መዝገብ አልተገኘም።', 'Payment record not found.', 'PAYMENT_NOT_FOUND');
  }

  const isAdmin = ADMIN_ROLES.includes(requester.role);
  if (!isAdmin && payment.user_id !== requester.id) {
    throw new AppError(403, 'ይህንን ደረሰኝ ለማየት ፈቃድ የለዎትም።', 'Forbidden to access this payment.', 'FORBIDDEN');
  }
  return payment;
}

async function getReceiptFileInfo(paymentId, requester) {
  const payment = await getAuthorizedPayment(paymentId, requester);
  const absolutePath = storageAdapter.resolveAbsoluteReceiptPath(payment.receipt_file_path);
  return {
    absolutePath,
    mimeType: payment.receipt_mime_type,
    originalName: payment.receipt_original_name,
  };
}

async function getApprovedVoucherPdf(paymentId, requester) {
  const payment = await getAuthorizedPayment(paymentId, requester);
  if (payment.verification_status !== VERIFICATION_STATUSES.APPROVED) {
    throw new AppError(
      400,
      'ኦፊሴላዊ የህብረት ስራ ደረሰኝ የሚወርደው ለጸደቁ ክፍያዎች ብቻ ነው።',
      'Official cooperative voucher is only available for approved payments.',
      'VOUCHER_ONLY_FOR_APPROVED'
    );
  }
  const pdfBuffer = await voucherAdapter.generatePaymentVoucherPdf(payment);
  return {
    pdfBuffer,
    filename: `MudaySACCO_Voucher_${payment.payment_tracking_no}.pdf`,
  };
}

async function verifyPayment({ paymentId, adminUser, action, adminReviewNote, ipAddress = null }) {
  const normalizedAction = String(action || '').toUpperCase();
  if (!['APPROVE', 'REJECT'].includes(normalizedAction)) {
    throw new AppError(422, 'ትክክለኛ እርምጃ (APPROVE ወይም REJECT) ይምረጡ።', 'Action must be APPROVE or REJECT.', 'INVALID_ACTION');
  }

  if (normalizedAction === 'REJECT' && (!adminReviewNote || adminReviewNote.trim().length < 4)) {
    throw new AppError(
      422,
      'ደረሰኝ ውድቅ ሲደረግ ምክንያቱን በግልጽ መጻፍ ግዴታ ነው።',
      'A clear rejection reason is required when rejecting a receipt.',
      'REJECTION_REASON_REQUIRED'
    );
  }

  const { map: settingsMap } = await referenceRepo.getAllSettings();
  const shareUnitPrice = Number(settingsMap.share_unit_price_etb || 500);
  const minInitialShares = Number(settingsMap.min_initial_shares || 10);

  const updatedPayment = await withTransaction(async (conn) => {
    const locked = await paymentRepo.findByIdForUpdate(Number(paymentId), conn);
    if (!locked) {
      throw new AppError(404, 'የክፍያ መዝገብ አልተገኘም።', 'Payment record not found.', 'PAYMENT_NOT_FOUND');
    }

    if (locked.verification_status !== VERIFICATION_STATUSES.PENDING) {
      throw new AppError(
        409,
        `ይህ ደረሰኝ አስቀድሞ ተመርምሯል (ሁኔታ: ${locked.verification_status})።`,
        `This payment has already been reviewed (status: ${locked.verification_status}).`,
        'ALREADY_VERIFIED'
      );
    }

    if (
      adminUser.role === 'REGIONAL_ADMIN' &&
      adminUser.assigned_region_id &&
      Number(adminUser.assigned_region_id) !== Number(locked.member_region_id)
    ) {
      throw new AppError(
        403,
        'በተመደቡበት ክልል ውስጥ ያሉ ክፍያዎችን ብቻ ማጽደቅ ይችላሉ።',
        'Regional admins can only verify payments inside their assigned regional category.',
        'OUTSIDE_ADMIN_REGION'
      );
    }

    const nextStatus =
      normalizedAction === 'APPROVE' ? VERIFICATION_STATUSES.APPROVED : VERIFICATION_STATUSES.REJECTED;

    await conn.execute(
      `UPDATE payments
       SET verification_status = ?, verified_by_admin_id = ?, verified_at = NOW(), admin_review_note = ?
       WHERE id = ?`,
      [nextStatus, adminUser.id, adminReviewNote ? adminReviewNote.trim() : null, locked.id]
    );

    if (nextStatus === VERIFICATION_STATUSES.APPROVED) {
      const shareComp = Number(locked.share_component_etb || 0);
      const saveComp = Number(locked.saving_component_etb || 0);
      const addedShares = Math.floor(shareComp / shareUnitPrice);

      await conn.execute(
        `UPDATE member_profiles
         SET approved_share_count = approved_share_count + ?,
             approved_share_amount_etb = approved_share_amount_etb + ?,
             approved_savings_amount_etb = approved_savings_amount_etb + ?,
             last_paid_billing_period = CASE
               WHEN ? > 0 AND (last_paid_billing_period IS NULL OR ? > last_paid_billing_period) THEN ?
               ELSE last_paid_billing_period
             END
         WHERE user_id = ?`,
        [addedShares, shareComp, saveComp, saveComp, locked.billing_period, locked.billing_period, locked.user_id]
      );

      // Check initial share activation threshold (BRL-02)
      const [mpRows] = await conn.execute(
        `SELECT approved_share_count, approved_share_amount_etb, initial_share_paid FROM member_profiles WHERE user_id = ?`,
        [locked.user_id]
      );
      const mp = mpRows[0];
      const meetsThreshold =
        mp.approved_share_count >= minInitialShares ||
        Number(mp.approved_share_amount_etb) >= minInitialShares * shareUnitPrice;

      if (!mp.initial_share_paid && (locked.payment_type === PAYMENT_TYPES.INITIAL_SHARE || meetsThreshold)) {
        await conn.execute(
          `UPDATE member_profiles SET initial_share_paid = TRUE, initial_share_paid_at = NOW() WHERE user_id = ?`,
          [locked.user_id]
        );
        await conn.execute(
          `UPDATE users SET account_status = ? WHERE id = ? AND account_status = ?`,
          [ACCOUNT_STATUSES.ACTIVE_MEMBER, locked.user_id, ACCOUNT_STATUSES.PENDING_INITIAL_SHARE]
        );
      }
    }

    await referenceRepo.writeAuditLog(
      {
        actorUserId: adminUser.id,
        actionType: nextStatus === 'APPROVED' ? 'PAYMENT_APPROVED' : 'PAYMENT_REJECTED',
        entityType: 'PAYMENT',
        entityId: locked.id,
        summaryEn: `${nextStatus} payment ${locked.payment_tracking_no} (${locked.amount_paid_etb} ETB)`,
        summaryAm: `የክፍያ ደረሰኝ ${locked.payment_tracking_no} (${locked.amount_paid_etb} ብር) ${
          nextStatus === 'APPROVED' ? 'ጸድቋል' : 'ውድቅ ተደርጓል'
        }`,
        metadata: { adminReviewNote, memberUserId: locked.user_id },
        ipAddress,
      },
      conn
    );

    return paymentRepo.findById(locked.id, conn);
  });

  // Notify member across SMS / Email / Telegram about approval or rejection
  const member = await userRepo.findById(updatedPayment.user_id);
  const typeLabel = PAYMENT_TYPE_LABELS[updatedPayment.payment_type] || {
    en: updatedPayment.payment_type,
    am: updatedPayment.payment_type,
  };
  const isApproved = updatedPayment.verification_status === VERIFICATION_STATUSES.APPROVED;

  notificationService
    .sendTransactionalNotification({
      member,
      obligationType: isApproved ? OBLIGATION_TYPES.RECEIPT_APPROVED : OBLIGATION_TYPES.RECEIPT_REJECTED,
      templateCode: isApproved ? 'TPL_RECEIPT_APPROVED' : 'TPL_RECEIPT_REJECTED',
      variables: {
        trackingNo: updatedPayment.payment_tracking_no,
        amountDueEtb: updatedPayment.amount_paid_etb,
        paymentTypeEn: typeLabel.en,
        paymentTypeAm: typeLabel.am,
        billingPeriod: updatedPayment.billing_period,
        reviewNote: updatedPayment.admin_review_note || '',
      },
      triggeredByAdminId: adminUser.id,
    })
    .catch((err) => logger.warn('Verification notification failed non-fatally', { error: err.message }));

  return formatPaymentResponse(updatedPayment);
}

module.exports = {
  submitPayment,
  formatPaymentResponse,
  getMyHistory,
  getAuthorizedPayment,
  getReceiptFileInfo,
  getApprovedVoucherPdf,
  verifyPayment,
};
