process.env.NODE_ENV = 'test';
process.env.ENABLE_SCHEDULER = 'false';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { pool, query } = require('../src/config/db');
const { toEthiopianDate } = require('../src/utils/ethiopianCalendar');

let server;
let baseUrl;
let createdUserId;
let createdPaymentId;
let createdPaymentRef = `TESTFT${Date.now()}`;
let memberToken;
let adminToken;

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

test.before(async () => {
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
  // Clean up test records safely
  if (createdPaymentId) {
    await query('DELETE FROM audit_logs WHERE entity_type = "PAYMENT" AND entity_id = ?', [
      String(createdPaymentId),
    ]);
    await query('DELETE FROM payments WHERE id = ?', [createdPaymentId]);
  }
  if (createdUserId) {
    await query('DELETE FROM notification_logs WHERE user_id = ?', [createdUserId]);
    await query('DELETE FROM audit_logs WHERE actor_user_id = ? OR (entity_type = "USER" AND entity_id = ?)', [
      createdUserId,
      String(createdUserId),
    ]);
    await query('DELETE FROM users WHERE id = ?', [createdUserId]);
  }
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('Ethiopian calendar conversion matches 2026-12-02 -> Hidar 23, 2019', () => {
  const eth = toEthiopianDate('2026-12-02T10:00:00+03:00');
  assert.equal(eth.year, 2019);
  assert.equal(eth.month, 3);
  assert.equal(eth.day, 23);
  assert.equal(eth.monthNameEn, 'Hidar');
});

test('GET /api/v1/public/bootstrap returns 15 regional categories and partner banks', async () => {
  const res = await fetch(`${baseUrl}/api/v1/public/bootstrap`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.regionalCategories.length, 15);
  assert.ok(body.data.partnerBanks.length >= 10);
  assert.equal(body.data.organization.nameEn, 'MUDAY SAVING AND CREDIT COOPERATIVE');
});

test('POST /api/v1/auth/register rejects invalid regional category with 422', async () => {
  const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstNameEn: 'Test',
      fatherNameEn: 'User',
      grandfatherNameEn: 'Demo',
      phoneNumber: '+251988887766',
      email: `invalid_reg_${Date.now()}@mudaysacco.et`,
      nationalKebeleId: `NID-${Date.now()}`,
      regionCategoryId: 99,
      subCityOrZone: 'Bole',
      password: 'Password@123',
    }),
  });
  assert.equal(res.status, 422);
});

test('Member registration under Addis Ababa (1), payment submission, duplicate ref block, admin approval, PDF voucher & multi-channel notification', async () => {
  const ts = Date.now();
  const uniquePhone = `+2519${String(ts).slice(-8)}`;
  const uniqueEmail = `testmember_${ts}@mudaysacco.et`;

  // 1. Register under Region 1 (Addis Ababa)
  const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstNameEn: 'Yonas',
      fatherNameEn: 'Bekele',
      grandfatherNameEn: 'Desta',
      fullNameAm: 'ዮናስ በቀለ ደስታ',
      phoneNumber: uniquePhone,
      email: uniqueEmail,
      nationalKebeleId: `ET-TEST-${ts}`,
      regionCategoryId: 1,
      subCityOrZone: 'Kirkos Sub-City',
      woredaKebele: 'Woreda 02',
      subscribedShareCount: 10,
      monthlySavingCommitmentEtb: 1500,
      preferredLanguage: 'am',
      password: 'Password@123',
    }),
  });

  assert.equal(regRes.status, 201);
  const regBody = await regRes.json();
  assert.equal(regBody.success, true);
  assert.ok(regBody.data.user.memberCode.startsWith('MS-AA-'));
  assert.equal(regBody.data.user.accountStatus, 'PENDING_INITIAL_SHARE');
  assert.equal(regBody.data.user.regionCategory.id, 1);

  createdUserId = regBody.data.user.id;
  memberToken = regBody.data.accessToken;

  // 2. Submit Initial Share receipt using FormData + PNG Blob
  const form = new FormData();
  form.append('paymentType', 'INITIAL_SHARE');
  form.append('billingPeriod', '2026-12');
  form.append('amountPaidEtb', '5000');
  form.append('paymentDate', '2026-12-02T09:30:00+03:00');
  form.append('paymentLocationCity', 'Addis Ababa - Kirkos');
  form.append('bankId', '1');
  form.append('bankBranchName', 'CBE Kirkos Branch');
  form.append('bankReferenceNo', createdPaymentRef);
  form.append('memberNote', 'Automated test initial share receipt');
  form.append('receiptFile', new Blob([TINY_PNG], { type: 'image/png' }), 'receipt.png');

  const payRes = await fetch(`${baseUrl}/api/v1/payments/submit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: form,
  });
  assert.equal(payRes.status, 201);
  const payBody = await payRes.json();
  assert.equal(payBody.data.verificationStatus, 'PENDING');
  assert.equal(payBody.data.registeredRegionCategory.code, 'REG-AA');
  createdPaymentId = payBody.data.id;

  // 3. Duplicate bank reference must return 409 Conflict
  const dupForm = new FormData();
  dupForm.append('paymentType', 'INITIAL_SHARE');
  dupForm.append('billingPeriod', '2026-12');
  dupForm.append('amountPaidEtb', '5000');
  dupForm.append('paymentDate', '2026-12-02T09:30:00+03:00');
  dupForm.append('paymentLocationCity', 'Addis Ababa - Kirkos');
  dupForm.append('bankId', '1');
  dupForm.append('bankBranchName', 'CBE Kirkos Branch');
  dupForm.append('bankReferenceNo', createdPaymentRef);
  dupForm.append('receiptFile', new Blob([TINY_PNG], { type: 'image/png' }), 'receipt.png');

  const dupRes = await fetch(`${baseUrl}/api/v1/payments/submit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: dupForm,
  });
  assert.equal(dupRes.status, 409);

  // 4. Sign in as seeded Super Admin
  const adminLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: 'admin@mudaysacco.et',
      password: 'Admin@12345',
    }),
  });
  assert.equal(adminLoginRes.status, 200);
  const adminLoginBody = await adminLoginRes.json();
  adminToken = adminLoginBody.data.accessToken;

  // 5. Filter Admin Payments by Region 1 (Addis Ababa) and find createdPaymentId
  const listRes = await fetch(`${baseUrl}/api/v1/admin/payments?regionCategoryId=1&status=PENDING`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.ok(listBody.data.some((p) => p.id === createdPaymentId));

  // 6. Approve Payment -> updates member balance & activates account
  const approveRes = await fetch(`${baseUrl}/api/v1/admin/payments/${createdPaymentId}/verify`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'APPROVE',
      adminReviewNote: 'Verified in automated test',
    }),
  });
  assert.equal(approveRes.status, 200);
  const approveBody = await approveRes.json();
  assert.equal(approveBody.data.verificationStatus, 'APPROVED');

  // Verify member dashboard now shows ACTIVE_MEMBER and 5,000 ETB share balance
  const dashRes = await fetch(`${baseUrl}/api/v1/member/dashboard`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(dashRes.status, 200);
  const dashBody = await dashRes.json();
  assert.equal(dashBody.data.member.accountStatus, 'ACTIVE_MEMBER');
  assert.equal(dashBody.data.financialSummary.approvedShareAmountEtb, 5000);

  // 7. Download Official PDF Voucher for Approved Payment
  const voucherRes = await fetch(`${baseUrl}/api/v1/payments/${createdPaymentId}/voucher`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(voucherRes.status, 200);
  assert.equal(voucherRes.headers.get('content-type'), 'application/pdf');
  const pdfBuf = Buffer.from(await voucherRes.arrayBuffer());
  assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');

  // 8. Check Unpaid Compliance Queue A (Unpaid Initial Share) and dispatch multi-channel notification
  const unpaidRes = await fetch(`${baseUrl}/api/v1/admin/compliance/unpaid?queue=UNPAID_INITIAL_SHARE`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(unpaidRes.status, 200);
  const unpaidBody = await unpaidRes.json();
  assert.ok(unpaidBody.data.length >= 1);

  const notifRes = await fetch(`${baseUrl}/api/v1/admin/notifications/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      memberIds: [createdUserId],
      obligationType: 'GENERAL_NOTICE',
      channels: ['SMS', 'EMAIL'],
      language: 'bilingual',
      customNote: 'Automated integration test notification',
    }),
  });
  assert.equal(notifRes.status, 200);
  const notifBody = await notifRes.json();
  assert.equal(notifBody.data.dispatchedCount, 2);

  // 9. Health, Swagger OpenAPI, 15-Region Summary, and UTF-8 BOM CSV export
  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const healthBody = await healthRes.json();
  assert.equal(healthBody.database, 'CONNECTED');

  const docsRes = await fetch(`${baseUrl}/api/docs.json`);
  assert.equal(docsRes.status, 200);
  const docsBody = await docsRes.json();
  assert.equal(docsBody.openapi, '3.0.3');
  const docPaths = Object.keys(docsBody.paths || {});
  assert.ok(docPaths.length >= 25, `Expected >= 25 OpenAPI paths, got ${docPaths.length}`);
  assert.ok(docPaths.includes('/api/v1/auth/register'));
  assert.ok(docPaths.includes('/api/v1/payments/submit'));
  assert.ok(docPaths.includes('/api/v1/admin/payments'));

  const summaryRes = await fetch(`${baseUrl}/api/v1/admin/regions/summary`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(summaryRes.status, 200);
  const summaryBody = await summaryRes.json();
  assert.equal(summaryBody.data.regions.length, 15);

  const csvRes = await fetch(`${baseUrl}/api/v1/admin/members/export?regionCategoryId=1`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.includes('Member Code'));
});
