# MUDAY SAVING AND CREDIT COOPERATIVE — Complete 42 HTTP API Test Document

**Document ID**: MSACCO-API-TEST-PLAN-V1.0  
**Related Specification**: `MSACCO-BRD-SRS-2026-V1.0`  
**Automated Test Script**: [all-42-apis.test.js](file:///d:/Program/Muday%20MF/backend-nodejs/tests/all-42-apis.test.js)  
**Target Coverage**: All **42 HTTP API operations** across **41 unique REST endpoints**

---

## 1. Execution Instructions

### Option A — Self-Contained Automated Run (Default)
Boots an isolated in-process HTTP server against the live MySQL 8.0 `muday_sacco` database, executes all 42 API test cases in sequence, restores modified settings/templates, deletes temporary test rows/files, and outputs a 42-API pass/fail matrix:
```powershell
cd "d:\Program\Muday MF"
npm run test:all-apis
```

### Option B — Against an Already-Running Backend (`http://localhost:5000`)
```powershell
cd "d:\Program\Muday MF\backend-nodejs"
$env:TEST_BASE_URL="http://localhost:5000"
npm run test:all-apis
```
*(Note: `POST /api/v1/auth/reset-password` test requires `devPreviewOtp` returned when `NODE_ENV=development` or `NODE_ENV=test`, which is enabled in your local `.env`.)*

---

## 2. Complete 42-API Test Case Matrix

### A. System & Documentation
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-01` | `GET /health` | Public | Query health check endpoint | `200 OK`, `status: "OK"`, `database: "CONNECTED"` | NFR-AVAIL-001 |

### B. Public Bilingual Website (`Public`)
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-02` | `GET /api/v1/public/bootstrap` | Public | `?lang=am` | `200 OK`, 15 `regionalCategories`, `>= 10` `partnerBanks`, official bilingual org names, Ethiopian calendar | BR-001, FR-PUB-001 |
| `TC-API-03` | `POST /api/v1/public/contact` | Public | Submit inquiry with `regionCategoryId: 1` | `201 Created`, returns `inquiryId` | FR-PUB-003 |

### C. Member Registration, Authentication & Telegram Linking (`Auth`)
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-04` | `POST /api/v1/auth/register` | Public | Negative: invalid `regionCategoryId: 99`; Positive: valid member under Region `1` (Addis Ababa) | `422` on invalid region; `201 Created` on valid (`MS-AA-...`, `PENDING_INITIAL_SHARE`, JWT returned) | BR-004, BR-005, FR-AUTH-001 |
| `TC-API-05` | `POST /api/v1/auth/login` | Public | Login as Super Admin (`admin@mudaysacco.et`) and new test member | `200 OK`, returns `accessToken`, `refreshToken`, role & region | FR-AUTH-004 |
| `TC-API-06` | `GET /api/v1/auth/me` | Member JWT | `Authorization: Bearer <memberToken>` | `200 OK`, returns member profile & `regionCategory.code === 'REG-AA'` | FR-AUTH-004 |
| `TC-API-07` | `POST /api/v1/auth/refresh` | Refresh Token | Pass rotated `refreshToken` in body/cookie | `200 OK`, returns new rotated `accessToken` + `refreshToken` | FR-AUTH-004 |
| `TC-API-08` | `POST /api/v1/auth/forgot-password` | Public | Request 6-digit OTP for test member (`channel: "EMAIL"`) | `200 OK`, `sent: true` (+ `devPreviewOtp` in dev/test mode) | FR-AUTH-006 |
| `TC-API-09` | `POST /api/v1/auth/reset-password` | Public | Submit `identifier`, `otp`, `newPassword`; verify login with `newPassword` | `200 OK`, subsequent login succeeds with new password | FR-AUTH-006 |
| `TC-API-10` | `POST /api/v1/auth/telegram-link` | Member JWT | Generate deep-link verification token | `200 OK`, returns `verificationToken` & `https://t.me/...` | FR-AUTH-005 |
| `TC-API-11` | `POST /api/v1/auth/telegram-link/verify` | Member JWT | Verify `verificationToken` + test `chatId` | `200 OK`, `user.telegramLinked === true` | FR-AUTH-005 |
| `TC-API-12` | `POST /api/v1/auth/logout` | Refresh Token | Revoke `refreshToken` and verify reuse returns `401` | `200 OK` on logout; `401` on subsequent refresh | FR-AUTH-004 |

### D. Member Self-Service Portal (`Member`)
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-13` | `GET /api/v1/member/dashboard` | Member JWT | Retrieve member balances & compliance state | `200 OK`, `pendingObligation`, `todayEthiopian`, `financialSummary` | FR-MEM-001 |
| `TC-API-14` | `PATCH /api/v1/member/profile` | Member JWT | Update `preferredLanguage: "en"` & `subCityOrZone` | `200 OK`, updated profile reflected | FR-PUB-004 |

### E. Share & Monthly Savings Receipts (`Payments`)
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-15` | `POST /api/v1/payments/submit` | Member JWT | Multipart upload PNG slip (`INITIAL_SHARE`, 5000 ETB); also verify duplicate bank ref returns `409` | `201 Created` (`PENDING`); duplicate ref returns `409 Conflict` | BR-006..008, FR-MEM-002..004 |
| `TC-API-16` | `GET /api/v1/payments/my-history` | Member JWT | `?page=1&limit=10&type=ALL&status=ALL` | `200 OK`, includes submitted payment tracking number | FR-MEM-005 |
| `TC-API-17` | `GET /api/v1/payments/{id}` | Member JWT | Fetch own payment by ID | `200 OK`, includes `registeredRegionCategory` & `bank` | FR-MEM-005 |
| `TC-API-18` | `GET /api/v1/payments/{id}/receipt` | Member JWT | Stream uploaded PNG receipt | `200 OK`, `Content-Type: image/png` | FR-MEM-004 |
| `TC-API-19` | `GET /api/v1/payments/{id}/voucher` | Member JWT | Before approval returns `400`; after approval returns PDF | `400` while `PENDING`; `200 OK` (`application/pdf`, `%PDF-`) after approval | FR-MEM-005 |

### F. Telegram Bot Webhook (`Telegram`)
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-20` | `POST /api/v1/telegram/webhook` | Webhook | Simulate Telegram `/start <token>` payload | `200 OK`, `{ ok: true }`, links `telegram_chat_id` | FR-AUTH-005 |

### G. Admin 15-Region Analytics, Receipt Verification & Member Directory (`Admin`)
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-21` | `GET /api/v1/admin/regions/summary` | Admin JWT | `?billingPeriod=2026-12` | `200 OK`, all **15** regional category rows + KPI totals | BR-009, FR-ADM-001 |
| `TC-API-22` | `GET /api/v1/admin/payments` | Admin JWT | `?regionCategoryId=1&status=PENDING` | `200 OK`, filters strictly by Addis Ababa & shows deposit branch/loc | BR-009, BR-010, FR-ADM-002 |
| `TC-API-23` | `GET /api/v1/admin/payments/{id}` | Admin JWT | Inspect single payment record | `200 OK`, matches payment tracking number & metadata | FR-ADM-003 |
| `TC-API-24` | `PATCH /api/v1/admin/payments/{id}/verify` | Admin JWT | `REJECT` first receipt (test resubmission), then `APPROVE` resubmitted receipt | `200 OK`, increments member share balance & activates `ACTIVE_MEMBER` | BR-011, FR-ADM-004 |
| `TC-API-25` | `GET /api/v1/admin/members` | Admin JWT | `?regionCategoryId=1&search=...` | `200 OK`, returns matching regional members | FR-ADM-005 |
| `TC-API-26` | `GET /api/v1/admin/members/export` | Admin JWT | `?regionCategoryId=1` | `200 OK`, `text/csv`, UTF-8 BOM `\uFEFF` header | FR-ADM-005 |

### H. Delinquency Compliance & Multi-Channel Notification Engine (`Admin`)
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-27` | `GET /api/v1/admin/compliance/unpaid` | Admin JWT | Test both `queue=UNPAID_INITIAL_SHARE` and `queue=OVERDUE_MONTHLY_SAVING` | `200 OK`, returns flagged members filterable by 15 regions | BR-012, FR-NOT-001 |
| `TC-API-28` | `GET /api/v1/admin/notifications/templates` | Admin JWT | Fetch bilingual template catalog | `200 OK`, `>= 5` templates | FR-NOT-003 |
| `TC-API-29` | `POST /api/v1/admin/notifications/send` | Admin JWT | Dispatch `SMS`, `EMAIL`, `TELEGRAM` (plus unlinked TG to generate a retryable `FAILED` log) | `200 OK`, returns `batchId` & channel counts | BR-013, FR-NOT-002 |
| `TC-API-30` | `POST /api/v1/admin/notifications/voice-call` | Admin JWT | Log manual voice call follow-up | `201 Created`, `channel: "VOICE_CALL_LOG"` | FR-NOT-002 |
| `TC-API-31` | `GET /api/v1/admin/notifications/logs` | Admin JWT | Filter delivery audit logs | `200 OK`, contains dispatched SMS/Email/TG/Voice logs | FR-NOT-004 |
| `TC-API-32` | `POST /api/v1/admin/notifications/{id}/retry` | Admin JWT | Retry the failed Telegram log after linking Telegram | `200 OK`, status transitions to `SENT` / `DELIVERED` | FR-NOT-004 |
| `TC-API-33` | `POST /api/v1/admin/notifications/run-scheduler` | Super Admin | Trigger automated daily delinquency scan | `200 OK`, completes cleanly | FR-NOT-005 |

### I. Super Admin Settings, Partner Banks, Templates, Users, Audit & Inquiries (`Admin`)
| Test ID | Method & Endpoint | Auth / Role | Input / Test Scenario | Expected Status & Assertions | SRS Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-API-34` | `GET /api/v1/admin/settings` | Admin JWT | Fetch settings, banks, templates & regions | `200 OK`, complete configuration bundle | NFR-FLEX-001 |
| `TC-API-35` | `PATCH /api/v1/admin/settings` | Super Admin | Temporarily update & restore `reminder_throttle_hours` | `200 OK`, updated & restored cleanly | NFR-FLEX-001 |
| `TC-API-36` | `POST /api/v1/admin/banks` | Super Admin | Create temporary test bank | `200 OK`, returns new bank ID | NFR-FLEX-001 |
| `TC-API-37` | `PUT /api/v1/admin/banks/{id}` | Super Admin | Update temporary test bank name/account | `200 OK`, updated bank returned | NFR-FLEX-001 |
| `TC-API-38` | `PUT /api/v1/admin/templates/{id}` | Super Admin | Update & restore template title | `200 OK`, updated template returned | FR-NOT-003 |
| `TC-API-39` | `PATCH /api/v1/admin/users/{id}` | Super Admin | Update test user `accountStatus` / `regionCategoryId` | `200 OK`, updated user returned | FR-ADM-005 |
| `TC-API-40` | `GET /api/v1/admin/audit-logs` | Admin JWT | Query immutable audit trail | `200 OK`, includes actions logged during test run | NFR-SEC-001 |
| `TC-API-41` | `GET /api/v1/admin/inquiries` | Admin JWT | List Contact Us inquiries (including `TC-API-03`) | `200 OK`, contains submitted test inquiry | FR-PUB-003 |
| `TC-API-42` | `PATCH /api/v1/admin/inquiries/{id}` | Admin JWT | Mark test inquiry as `RESOLVED` | `200 OK`, inquiry updated | FR-PUB-003 |
