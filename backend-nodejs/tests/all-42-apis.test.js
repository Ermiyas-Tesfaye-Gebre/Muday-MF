process.env.NODE_ENV = 'test';
process.env.ENABLE_SCHEDULER = 'false';

const fs = require('fs');
const path = require('path');
const http = require('http');
const test = require('node:test');
const assert = require('node:assert/strict');

const app = require('../src/app');
const { pool, query } = require('../src/config/db');
const storageAdapter = require('../src/adapters/storage.adapter');

const EXTERNAL_BASE_URL = process.env.TEST_BASE_URL ? process.env.TEST_BASE_URL.replace(/\/$/, '') : null;

let server;
let baseUrl;

// Shared state across sequential 42-API workflow
const state = {
  maxNotifLogIdBefore: 0,
  maxAuditLogIdBefore: 0,
  adminToken: null,
  memberUserId: null,
  memberCode: null,
  memberEmail: `api42_${Date.now()}@mudaysacco.et`,
  memberPhone: `+2519${String(Date.now()).slice(-8)}`,
  memberNationalId: `ET-API42-${Date.now()}`,
  memberPassword: 'TestPass@123',
  memberNewPassword: 'NewTestPass@456',
  memberToken: null,
  memberRefreshToken: null,
  resetOtp: null,
  tgToken1: null,
  tgToken2: null,
  failedTgLogId: null,
  paymentId1: null,
  paymentId2: null,
  paymentRef1: `FT42A${Date.now()}`,
  paymentRef2: `FT42B${Date.now()}`,
  receiptFilesToDelete: [],
  inquiryId: null,
  tempBankId: null,
  originalThrottleSetting: '24',
  templateId: null,
  originalTemplateTitleEn: null,
};

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

test.before(async () => {
  const [maxNotif] = await query('SELECT COALESCE(MAX(id), 0) AS maxId FROM notification_logs');
  const [maxAudit] = await query('SELECT COALESCE(MAX(id), 0) AS maxId FROM audit_logs');
  state.maxNotifLogIdBefore = maxNotif.maxId;
  state.maxAuditLogIdBefore = maxAudit.maxId;

  if (EXTERNAL_BASE_URL) {
    baseUrl = EXTERNAL_BASE_URL;
    return;
  }

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  try {
    // Delete temporary receipt files uploaded during test
    for (const relPath of state.receiptFilesToDelete) {
      try {
        const abs = storageAdapter.resolveAbsoluteReceiptPath(relPath);
        if (fs.existsSync(abs)) fs.unlinkSync(abs);
      } catch {
        // Ignore cleanup errors
      }
    }

    // Restore settings if modified
    await query('UPDATE system_settings SET setting_value = ? WHERE setting_key = ?', [
      state.originalThrottleSetting,
      'reminder_throttle_hours',
    ]);

    // Restore template if modified
    if (state.templateId && state.originalTemplateTitleEn) {
      await query('UPDATE notification_templates SET title_en = ? WHERE id = ?', [
        state.originalTemplateTitleEn,
        state.templateId,
      ]);
    }

    // Delete temporary test records in FK-safe order
    if (state.paymentId2) {
      await query('DELETE FROM payments WHERE id = ?', [state.paymentId2]);
    }
    if (state.paymentId1) {
      await query('DELETE FROM payments WHERE id = ?', [state.paymentId1]);
    }
    if (state.inquiryId) {
      await query('DELETE FROM contact_inquiries WHERE id = ?', [state.inquiryId]);
    }
    if (state.tempBankId) {
      await query('DELETE FROM partner_banks WHERE id = ?', [state.tempBankId]);
    }
    await query('DELETE FROM notification_logs WHERE id > ?', [state.maxNotifLogIdBefore]);
    await query('DELETE FROM audit_logs WHERE id > ?', [state.maxAuditLogIdBefore]);
    if (state.memberUserId) {
      await query('DELETE FROM users WHERE id = ?', [state.memberUserId]);
    }
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  }
});

// ---------------------------------------------------------------------------
// 1. SYSTEM
// ---------------------------------------------------------------------------
test('TC-API-01: GET /health returns OK and MySQL CONNECTED', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'OK');
  assert.equal(body.database, 'CONNECTED');
});

// ---------------------------------------------------------------------------
// 2. PUBLIC
// ---------------------------------------------------------------------------
test('TC-API-02: GET /api/v1/public/bootstrap returns 15 regional categories & partner banks', async () => {
  const res = await fetch(`${baseUrl}/api/v1/public/bootstrap?lang=am`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.regionalCategories.length, 15);
  assert.ok(body.data.partnerBanks.length >= 10);
  assert.equal(body.data.organization.nameEn, 'MUDAY SAVING AND CREDIT COOPERATIVE');
});

test('TC-API-03: POST /api/v1/public/contact stores visitor inquiry', async () => {
  const res = await fetch(`${baseUrl}/api/v1/public/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Automated Test Visitor',
      phone: '+251911223344',
      email: 'visitor42@mudaysacco.et',
      regionCategoryId: 1,
      subject: 'API-42 Automated Inquiry Test',
      message: 'Testing public contact inquiry submission and admin resolution.',
    }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.ok(body.data.inquiryId);
  state.inquiryId = body.data.inquiryId;
});

// ---------------------------------------------------------------------------
// 3. AUTH (Part 1: Register, Login, Me, Refresh, Forgot/Reset Password)
// ---------------------------------------------------------------------------
test('TC-API-04: POST /api/v1/auth/register rejects invalid region (422) and registers under Addis Ababa (201)', async () => {
  const badRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstNameEn: 'Bad',
      fatherNameEn: 'Region',
      grandfatherNameEn: 'Test',
      phoneNumber: '+251977665544',
      email: `bad_${Date.now()}@mudaysacco.et`,
      nationalKebeleId: `BAD-${Date.now()}`,
      regionCategoryId: 99,
      subCityOrZone: 'Bole',
      password: state.memberPassword,
    }),
  });
  assert.equal(badRes.status, 422);

  const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstNameEn: 'Selamawit',
      fatherNameEn: 'Tadesse',
      grandfatherNameEn: 'Ayele',
      fullNameAm: 'ሰላማዊት ታደሰ አየለ',
      gender: 'FEMALE',
      phoneNumber: state.memberPhone,
      email: state.memberEmail,
      nationalKebeleId: state.memberNationalId,
      regionCategoryId: 1,
      subCityOrZone: 'Bole Sub-City',
      woredaKebele: 'Woreda 03',
      subscribedShareCount: 10,
      monthlySavingCommitmentEtb: 1200,
      preferredLanguage: 'am',
      password: state.memberPassword,
    }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.ok(body.data.user.memberCode.startsWith('MS-AA-'));
  assert.equal(body.data.user.accountStatus, 'PENDING_INITIAL_SHARE');
  state.memberUserId = body.data.user.id;
  state.memberCode = body.data.user.memberCode;
  state.memberToken = body.data.accessToken;
  state.memberRefreshToken = body.data.refreshToken;
});

test('TC-API-05: POST /api/v1/auth/login authenticates Super Admin and Member', async () => {
  const adminRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: 'admin@mudaysacco.et',
      password: 'Admin@12345',
    }),
  });
  assert.equal(adminRes.status, 200);
  const adminBody = await adminRes.json();
  assert.equal(adminBody.data.user.role, 'SUPER_ADMIN');
  state.adminToken = adminBody.data.accessToken;

  const memRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: state.memberPhone,
      password: state.memberPassword,
    }),
  });
  assert.equal(memRes.status, 200);
  const memBody = await memRes.json();
  state.memberToken = memBody.data.accessToken;
  state.memberRefreshToken = memBody.data.refreshToken;
});

test('TC-API-06: GET /api/v1/auth/me returns current authenticated member profile', async () => {
  const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.user.id, state.memberUserId);
  assert.equal(body.data.user.regionCategory.code, 'REG-AA');
});

test('TC-API-07: POST /api/v1/auth/refresh rotates refresh token and issues new access token', async () => {
  const res = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: state.memberRefreshToken }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.accessToken);
  assert.notEqual(body.data.refreshToken, state.memberRefreshToken);
  state.memberToken = body.data.accessToken;
  state.memberRefreshToken = body.data.refreshToken;
});

test('TC-API-08: POST /api/v1/auth/forgot-password dispatches 6-digit OTP', async () => {
  const res = await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: state.memberEmail,
      channel: 'EMAIL',
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.sent, true);
  assert.match(String(body.data.devPreviewOtp), /^\d{6}$/);
  state.resetOtp = body.data.devPreviewOtp;
});

test('TC-API-09: POST /api/v1/auth/reset-password resets password and allows login with new password', async () => {
  const res = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: state.memberEmail,
      otp: state.resetOtp,
      newPassword: state.memberNewPassword,
    }),
  });
  assert.equal(res.status, 200);

  const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: state.memberEmail,
      password: state.memberNewPassword,
    }),
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  state.memberToken = loginBody.data.accessToken;
  state.memberRefreshToken = loginBody.data.refreshToken;
});

// ---------------------------------------------------------------------------
// 4. MEMBER SELF-SERVICE PORTAL
// ---------------------------------------------------------------------------
test('TC-API-13: GET /api/v1/member/dashboard returns member summary and Ethiopian date', async () => {
  const res = await fetch(`${baseUrl}/api/v1/member/dashboard`, {
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.member.id, state.memberUserId);
  assert.ok(body.data.financialSummary.todayEthiopian.year >= 2019);
});

test('TC-API-14: PATCH /api/v1/member/profile updates language preference and local address', async () => {
  const res = await fetch(`${baseUrl}/api/v1/member/profile`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${state.memberToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      preferredLanguage: 'en',
      subCityOrZone: 'Yeka Sub-City',
      woredaKebele: 'Woreda 09',
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.user.preferredLanguage, 'en');
  assert.equal(body.data.user.profile.subCityOrZone, 'Yeka Sub-City');
});

// ---------------------------------------------------------------------------
// 5. PAYMENTS (Submit, History, Detail, Receipt Stream, Duplicate Block)
// ---------------------------------------------------------------------------
test('TC-API-15: POST /api/v1/payments/submit uploads receipt (201) and blocks duplicate bank ref (409)', async () => {
  const form = new FormData();
  form.append('paymentType', 'INITIAL_SHARE');
  form.append('billingPeriod', '2026-12');
  form.append('amountPaidEtb', '5000');
  form.append('paymentDate', '2026-12-02T10:00:00+03:00');
  form.append('paymentLocationCity', 'Addis Ababa - Yeka');
  form.append('bankId', '1');
  form.append('bankBranchName', 'CBE Signal Branch');
  form.append('bankReferenceNo', state.paymentRef1);
  form.append('memberNote', 'API42 initial share upload');
  form.append('receiptFile', new Blob([TINY_PNG], { type: 'image/png' }), 'slip1.png');

  const res = await fetch(`${baseUrl}/api/v1/payments/submit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${state.memberToken}` },
    body: form,
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.data.verificationStatus, 'PENDING');
  state.paymentId1 = body.data.id;

  const [row] = await query('SELECT receipt_file_path FROM payments WHERE id = ?', [state.paymentId1]);
  if (row) state.receiptFilesToDelete.push(row.receipt_file_path);

  const dupForm = new FormData();
  dupForm.append('paymentType', 'INITIAL_SHARE');
  dupForm.append('billingPeriod', '2026-12');
  dupForm.append('amountPaidEtb', '5000');
  dupForm.append('paymentDate', '2026-12-02T10:00:00+03:00');
  dupForm.append('paymentLocationCity', 'Addis Ababa - Yeka');
  dupForm.append('bankId', '1');
  dupForm.append('bankBranchName', 'CBE Signal Branch');
  dupForm.append('bankReferenceNo', state.paymentRef1);
  dupForm.append('receiptFile', new Blob([TINY_PNG], { type: 'image/png' }), 'slip1.png');

  const dupRes = await fetch(`${baseUrl}/api/v1/payments/submit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${state.memberToken}` },
    body: dupForm,
  });
  assert.equal(dupRes.status, 409);
});

test('TC-API-16: GET /api/v1/payments/my-history lists member submitted payments', async () => {
  const res = await fetch(`${baseUrl}/api/v1/payments/my-history?page=1&limit=10`, {
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.some((p) => p.id === state.paymentId1));
});

test('TC-API-17: GET /api/v1/payments/{id} returns payment detail for owner', async () => {
  const res = await fetch(`${baseUrl}/api/v1/payments/${state.paymentId1}`, {
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.id, state.paymentId1);
  assert.equal(body.data.bankReferenceNo, state.paymentRef1);
});

test('TC-API-18: GET /api/v1/payments/{id}/receipt streams uploaded receipt binary', async () => {
  const res = await fetch(`${baseUrl}/api/v1/payments/${state.paymentId1}/receipt`, {
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  const buf = Buffer.from(await res.arrayBuffer());
  assert.deepEqual(buf, TINY_PNG);
});

// ---------------------------------------------------------------------------
// 6. ADMIN ANALYTICS, RECEIPT VERIFICATION & PDF VOUCHER
// ---------------------------------------------------------------------------
test('TC-API-21: GET /api/v1/admin/regions/summary returns all 15 standardized regional rows', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/regions/summary?billingPeriod=2026-12`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.regions.length, 15);
});

test('TC-API-22: GET /api/v1/admin/payments filters by regionCategoryId=1 and status=PENDING', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/payments?regionCategoryId=1&status=PENDING`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.some((p) => p.id === state.paymentId1));
});

test('TC-API-23: GET /api/v1/admin/payments/{id} returns full payment detail for admin', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/payments/${state.paymentId1}`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.id, state.paymentId1);
});

test('TC-API-24: PATCH /api/v1/admin/payments/{id}/verify rejects #1, accepts resubmission #2, and activates member', async () => {
  // Reject payment #1
  const rejectRes = await fetch(`${baseUrl}/api/v1/admin/payments/${state.paymentId1}/verify`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'REJECT',
      adminReviewNote: 'Slip image needs clearer reference number',
    }),
  });
  assert.equal(rejectRes.status, 200);
  const rejectBody = await rejectRes.json();
  assert.equal(rejectBody.data.verificationStatus, 'REJECTED');

  // Resubmit corrected receipt #2
  const resubForm = new FormData();
  resubForm.append('paymentType', 'INITIAL_SHARE');
  resubForm.append('billingPeriod', '2026-12');
  resubForm.append('amountPaidEtb', '5000');
  resubForm.append('paymentDate', '2026-12-02T10:15:00+03:00');
  resubForm.append('paymentLocationCity', 'Addis Ababa - Yeka');
  resubForm.append('bankId', '1');
  resubForm.append('bankBranchName', 'CBE Signal Branch');
  resubForm.append('bankReferenceNo', state.paymentRef2);
  resubForm.append('resubmittedFromPaymentId', String(state.paymentId1));
  resubForm.append('receiptFile', new Blob([TINY_PNG], { type: 'image/png' }), 'slip2_clear.png');

  const resubRes = await fetch(`${baseUrl}/api/v1/payments/submit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${state.memberToken}` },
    body: resubForm,
  });
  assert.equal(resubRes.status, 201);
  const resubBody = await resubRes.json();
  state.paymentId2 = resubBody.data.id;
  assert.equal(resubBody.data.resubmittedFromPaymentId, state.paymentId1);

  const [row2] = await query('SELECT receipt_file_path FROM payments WHERE id = ?', [state.paymentId2]);
  if (row2) state.receiptFilesToDelete.push(row2.receipt_file_path);

  // Approve payment #2
  const approveRes = await fetch(`${baseUrl}/api/v1/admin/payments/${state.paymentId2}/verify`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'APPROVE',
      adminReviewNote: 'Verified corrected initial share deposit',
    }),
  });
  assert.equal(approveRes.status, 200);
  const approveBody = await approveRes.json();
  assert.equal(approveBody.data.verificationStatus, 'APPROVED');
  assert.equal(approveBody.data.member.accountStatus, 'ACTIVE_MEMBER');
});

test('TC-API-19: GET /api/v1/payments/{id}/voucher blocks non-approved (400) and downloads official PDF for APPROVED (200)', async () => {
  const preVoucher = await fetch(`${baseUrl}/api/v1/payments/${state.paymentId1}/voucher`, {
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(preVoucher.status, 400);

  const res = await fetch(`${baseUrl}/api/v1/payments/${state.paymentId2}/voucher`, {
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  const buf = Buffer.from(await res.arrayBuffer());
  assert.equal(buf.subarray(0, 5).toString('ascii'), '%PDF-');
});

test('TC-API-25: GET /api/v1/admin/members lists regional member directory', async () => {
  const res = await fetch(
    `${baseUrl}/api/v1/admin/members?regionCategoryId=1&search=${encodeURIComponent(state.memberCode)}`,
    { headers: { Authorization: `Bearer ${state.adminToken}` } }
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.some((m) => m.member_code === state.memberCode));
});

test('TC-API-26: GET /api/v1/admin/members/export downloads UTF-8 BOM CSV', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/members/export?regionCategoryId=1`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('content-type').includes('text/csv'));
  const text = await res.text();
  assert.ok(text.includes('Member Code'));
  assert.ok(text.includes(state.memberCode));
});

// ---------------------------------------------------------------------------
// 7. DELINQUENCY COMPLIANCE, MULTI-CHANNEL NOTIFICATIONS & TELEGRAM LINKING
// ---------------------------------------------------------------------------
test('TC-API-27: GET /api/v1/admin/compliance/unpaid returns Queue A & Queue B members', async () => {
  const qA = await fetch(`${baseUrl}/api/v1/admin/compliance/unpaid?queue=UNPAID_INITIAL_SHARE`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(qA.status, 200);
  const qABody = await qA.json();
  assert.ok(Array.isArray(qABody.data));

  const qB = await fetch(
    `${baseUrl}/api/v1/admin/compliance/unpaid?queue=OVERDUE_MONTHLY_SAVING&regionCategoryId=1&billingPeriod=2026-12`,
    { headers: { Authorization: `Bearer ${state.adminToken}` } }
  );
  assert.equal(qB.status, 200);
  const qBBody = await qB.json();
  assert.ok(qBBody.data.some((m) => m.id === state.memberUserId));
});

test('TC-API-28: GET /api/v1/admin/notifications/templates lists bilingual templates', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/notifications/templates`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.length >= 5);
  state.templateId = body.data[0].id;
  state.originalTemplateTitleEn = body.data[0].title_en;
});

test('TC-API-29: POST /api/v1/admin/notifications/send dispatches SMS, Email & Telegram (creates retryable TG failure while unlinked)', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/notifications/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      memberIds: [state.memberUserId],
      obligationType: 'OVERDUE_MONTHLY_SAVING',
      billingPeriod: '2026-12',
      channels: ['SMS', 'EMAIL', 'TELEGRAM'],
      language: 'bilingual',
      overrideThrottle: true,
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.dispatchedCount, 2); // SMS + EMAIL succeed
  assert.equal(body.data.failedCount, 1); // TELEGRAM fails because not linked yet

  const tgChannelRes = body.data.results[0].channels.find((c) => c.channel === 'TELEGRAM');
  assert.ok(tgChannelRes?.logId);
  state.failedTgLogId = tgChannelRes.logId;
});

test('TC-API-30: POST /api/v1/admin/notifications/voice-call logs voice phone follow-up', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/notifications/voice-call`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      memberId: state.memberUserId,
      obligationType: 'OVERDUE_MONTHLY_SAVING',
      billingPeriod: '2026-12',
      callOutcomeNote: 'Member answered and promised to pay tomorrow',
    }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.data.channel, 'VOICE_CALL_LOG');
});

test('TC-API-31: GET /api/v1/admin/notifications/logs filters delivery logs', async () => {
  const res = await fetch(
    `${baseUrl}/api/v1/admin/notifications/logs?search=${encodeURIComponent(state.memberCode)}`,
    { headers: { Authorization: `Bearer ${state.adminToken}` } }
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.length >= 3);
});

test('TC-API-10: POST /api/v1/auth/telegram-link generates @MudaySaccoBot deep-link token', async () => {
  const genRes = await fetch(`${baseUrl}/api/v1/auth/telegram-link`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(genRes.status, 200);
  const genBody = await genRes.json();
  assert.ok(genBody.data.verificationToken);
  assert.ok(genBody.data.deepLinkUrl.includes('https://t.me/'));
  state.tgToken1 = genBody.data.verificationToken;
});

test('TC-API-11: POST /api/v1/auth/telegram-link/verify verifies token and binds telegram_chat_id', async () => {
  const verRes = await fetch(`${baseUrl}/api/v1/auth/telegram-link/verify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${state.memberToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      verificationToken: state.tgToken1,
      chatId: '998877661',
      telegramUsername: '@selam_api42',
    }),
  });
  assert.equal(verRes.status, 200);
  const verBody = await verRes.json();
  assert.equal(verBody.data.user.telegramLinked, true);
});

test('TC-API-20: POST /api/v1/telegram/webhook handles /start <token> deep link', async () => {
  const genRes = await fetch(`${baseUrl}/api/v1/auth/telegram-link`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${state.memberToken}` },
  });
  assert.equal(genRes.status, 200);
  state.tgToken2 = (await genRes.json()).data.verificationToken;

  const hookRes = await fetch(`${baseUrl}/api/v1/telegram/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        chat: { id: 998877662 },
        from: { username: 'selam_webhook' },
        text: `/start ${state.tgToken2}`,
      },
    }),
  });
  assert.equal(hookRes.status, 200);
  const hookBody = await hookRes.json();
  assert.equal(hookBody.ok, true);
});

test('TC-API-32: POST /api/v1/admin/notifications/{id}/retry retries failed Telegram log and succeeds', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/notifications/${state.failedTgLogId}/retry`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(['SENT', 'DELIVERED'].includes(body.data.delivery_status));
});

test('TC-API-33: POST /api/v1/admin/notifications/run-scheduler executes automated delinquency scan', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/notifications/run-scheduler`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
});

// ---------------------------------------------------------------------------
// 8. SUPER ADMIN CONFIG, BANKS, TEMPLATES, USERS, AUDIT & INQUIRIES
// ---------------------------------------------------------------------------
test('TC-API-34: GET /api/v1/admin/settings fetches settings, banks, templates, and regions', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/settings`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.settingsMap);
  assert.equal(body.data.regions.length, 15);
  state.originalThrottleSetting = String(body.data.settingsMap.reminder_throttle_hours || '24');
});

test('TC-API-35: PATCH /api/v1/admin/settings updates system settings', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/settings`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ reminder_throttle_hours: '12' }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.map.reminder_throttle_hours, 12);
});

test('TC-API-36: POST /api/v1/admin/banks creates a new partner bank', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/banks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      bankCode: `TB${String(Date.now()).slice(-6)}`,
      bankNameEn: 'Temp Test Bank',
      bankNameAm: 'ጊዜያዊ የሙከራ ባንክ',
      mudayAccountNumber: '999000111222',
      isActive: true,
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.id);
  state.tempBankId = body.data.id;
});

test('TC-API-37: PUT /api/v1/admin/banks/{id} updates partner bank details', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/banks/${state.tempBankId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      bankCode: `TB${String(Date.now()).slice(-6)}`,
      bankNameEn: 'Temp Test Bank Updated',
      bankNameAm: 'የተሻሻለ የሙከራ ባንክ',
      mudayAccountNumber: '999000111333',
      isActive: false,
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.bank_name_en, 'Temp Test Bank Updated');
});

test('TC-API-38: PUT /api/v1/admin/templates/{id} updates bilingual notification template', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/templates/${state.templateId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      titleEn: `${state.originalTemplateTitleEn} (Verified)`,
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.title_en, `${state.originalTemplateTitleEn} (Verified)`);
});

test('TC-API-39: PATCH /api/v1/admin/users/{id} updates member region assignment', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/users/${state.memberUserId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      regionCategoryId: 3, // Oromia
      accountStatus: 'ACTIVE_MEMBER',
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.region_category_id, 3);
});

test('TC-API-40: GET /api/v1/admin/audit-logs returns immutable audit trail', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/audit-logs?limit=20`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.length >= 1);
});

test('TC-API-41: GET /api/v1/admin/inquiries lists submitted Contact Us inquiries', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/inquiries?status=NEW`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.some((inq) => inq.id === state.inquiryId));
});

test('TC-API-42: PATCH /api/v1/admin/inquiries/{id} marks Contact Us inquiry RESOLVED', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/inquiries/${state.inquiryId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${state.adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status: 'RESOLVED',
      adminNote: 'Handled during automated 42-API verification',
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
});

test('TC-API-12: POST /api/v1/auth/logout revokes refresh token and blocks subsequent refresh', async () => {
  const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: state.memberRefreshToken }),
  });
  assert.equal(logoutRes.status, 200);

  const reuseRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: state.memberRefreshToken }),
  });
  assert.equal(reuseRes.status, 401);
});
