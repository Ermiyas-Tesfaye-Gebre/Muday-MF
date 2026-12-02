# MUDAY SAVING AND CREDIT COOPERATIVE (Muday SACCO)
**ሙዳይ ብድር እና ቁጠባ ኃላፊነቱ የተወሰነ የህብረት ስራ ማህበር**

Full-stack digital cooperative platform built according to **MSACCO-BRD-SRS-2026-V1.0**:
- **Frontend**: React.js 18 + Vite + Tailwind CSS + `react-i18next` (Amharic `አማርኛ` & English instant live toggle) + TanStack React Query
- **Backend**: Node.js + Express.js RESTful API (`/api/v1/*`) + OpenAPI 3.0 Swagger UI (`/api/docs`) + 4-Layer Clean Architecture
- **Database**: MySQL 8.0 (`muday_sacco`, InnoDB, `utf8mb4_unicode_ci`)

## Project Structure

```text
d:\Program\Muday MF\
├── backend-nodejs/
│   ├── migrations/          # 001_init_schema.sql, 002_seed_reference_data.sql, runner & demo seed
│   ├── src/
│   │   ├── adapters/        # storage, sms, email, telegram, pdf voucher adapters
│   │   ├── config/          # env, mysql2 pool, constants, swagger
│   │   ├── controllers/     # HTTP controllers (zero SQL)
│   │   ├── jobs/            # node-cron daily delinquency reminder scanner
│   │   ├── middlewares/     # JWT, RBAC, Zod validation, multer upload, i18n locale, error handler
│   │   ├── repositories/    # parameterized MySQL queries & ACID transactions
│   │   ├── routes/v1/       # public, auth, member, payments, admin, telegram webhook
│   │   ├── services/        # domain logic & multi-channel notification orchestration
│   │   └── utils/           # Ethiopian Calendar (ዓ.ም) converter, templates, logger
│   └── tests/               # Node native integration tests
└── frontend-react/
    └── src/
        ├── api/             # Axios client with JWT refresh interceptors
        ├── components/      # Bilingual Navbar, Footer, ReceiptViewerModal, StatusBadge
        ├── features/
        │   ├── public/      # Home (calculator + stats), About Us (15 regions), Contact Us
        │   ├── auth/        # Sign In, Sign Up (mandatory 15-region selection), Forgot Password OTP
        │   ├── member/      # Dashboard, Submit Share/Monthly Receipt, Payment History + PDF Voucher
        │   └── admin/       # 15-Region Analytics, Master Receipts, Member Directory + CSV, Unpaid & Notifier, Logs, Settings
        └── i18n/            # Amharic (am) & English (en) translation dictionaries
```

## Setup & Running Locally

### 1. Database Migration & Demo Seed
Ensure MySQL 8.0 is running and `backend-nodejs/.env` has your MySQL credentials (`DB_USER=root`, `DB_PASSWORD=Ermi12345`):
```bash
npm run db:setup
```

### 2. Start Backend REST API (Port `5000`)
```bash
npm run dev:backend
```
- Health Check: `http://localhost:5000/health`
- Swagger API Docs: `http://localhost:5000/api/docs`

### 3. Start Frontend Portal (Port `5173`)
```bash
npm run dev:frontend
```
- Web Portal: `http://localhost:5173`

### 4. Seeded Demo Accounts
- **Super Admin**: `admin@mudaysacco.et` / `Admin@12345`
- **Finance Admin (Oromia)**: `finance@mudaysacco.et` / `Admin@12345`
- **Active Member (Addis Ababa)**: `abebe@mudaysacco.et` / `Member@12345`
- **Active Member (Oromia)**: `chaltu@mudaysacco.et` / `Member@12345`
- **Pending Initial Share Member (Amhara)**: `mekdes@mudaysacco.et` / `Member@12345`

## Running Backend Integration Tests
```bash
npm run test:backend
```
