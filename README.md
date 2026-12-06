# DataIntel — Centralized Data Intelligence, Management & Distribution Platform

Enterprise-grade, modular SaaS platform to collect, normalize, verify, deduplicate, search, segment, package, and selectively distribute interconnected databases (**Students**, **Colleges**, **Companies**, **HR Contacts**, **Candidates & Job Openings**, **Training Programs**, and **Extensible Custom Domains**).

---

## What Is DataIntel? (Quick Overview)

DataIntel works like a **Verified Data Refinery & Secure Delivery Vault**:

1. **Collect (Import Management):** Upload messy spreadsheets (`.xlsx`, `.csv`), WhatsApp lists (`.txt`), Google Sheets, or JSON APIs. Columns are auto-mapped and scanned for errors or duplicates before entering the master database.
2. **Clean & Verify (Data Verification):** Inspect newly imported `Format Validated` or `Unverified` records, run automated **DNS MX domain checks** on email domains, perform **Field-Level Verification** (phone call / OTP / roster checks), merge fuzzy duplicates (`pg_trgm`), or add records to the Suppression List.
3. **Search & Package (AI & Search Engine + Orders & Exports):** Filter records using plain English (Natural Language-to-AST translator) or multi-condition `AND/OR` rules, then fulfill customer dataset orders with custom column selection, SHA-256 export checksums, and per-record sharing traceability.
4. **Govern & Isolate (RBAC + Customer Portal):** Role-based permissions protect unmasked PII, while external buyers access an isolated **Customer Portal** (`/portal`) showing only their own orders and purchased files.

---

## Key Features & UI Highlights

- **Crisp Light Executive UI:** High-clarity warm off-white canvas (`#F8FAFC`), fixed grouped left navigation sidebar, frosted sticky global search header (`Ctrl+K` / instant dropdown across Students, HR Contacts, Companies, Colleges), Recharts analytics widgets, and interactive 4-step workflow guide cards.
- **10-Step Staging Import Pipeline (`/imports`):** Interactive column mapper, inline row correction, duplicate resolution (`insert` / `merge` / `skip`), and atomic batch commit with full source provenance.
- **Data Quality & Verification Center (`/quality`):** Live quality KPIs, actionable worklists (`Pending Verification`, `Format Validated`, `Unverified`, `Missing Email`, `Missing Mobile`, `Needs Review`, `Stale >180d`), batch DNS MX mail-server verification, fuzzy duplicate review queue, and suppression list.
- **Record Lineage & Traceability Drawer:** Inspect source batches, field-level verification timestamps/methods, and complete customer export sharing history on any student, HR contact, or company record.
- **AI Natural Language Search (`/search`):** Deterministic query translator converts plain-English requests into inspectable, editable query filters executed directly against PostgreSQL—zero hallucinated results.
- **Production Security & Performance:** Helmet security headers, `express-rate-limit` on `/auth/login`, fail-fast Zod environment validation, `HttpOnly` JWT cookies, Postgres Row-Level Security (RLS) context, and Next.js `/api/v1` proxy.

---

## Architecture & Directory Structure

Backend and frontend are strictly separated for independent development and deployment (**Render** for Backend, **Vercel** for Frontend):

```
├── database/
│   ├── schema.sql          # Normalized PostgreSQL 16/18 DDL (3NF + pg_trgm + GIN + RLS)
│   └── seed.sql            # Default RBAC roles, permissions, taxonomies, skills, sources
├── backend/                # Node.js + Express.js + TypeScript + Prisma + BullMQ + Swagger
│   ├── prisma/schema.prisma
│   ├── prisma/seed.ts
│   ├── src/
│   │   ├── app.ts          # Express setup, Helmet, rate limiter, Swagger UI (/api/docs)
│   │   ├── config/         # Zod env validation & OpenAPI Swagger spec
│   │   ├── core/           # Prisma + RLS context, JWT/HttpOnly cookies, normalization, storage, BullMQ
│   │   └── modules/        # Domain modules:
│   │       ├── auth/       # Login, HttpOnly cookies, RBAC, User Management
│   │       ├── taxonomy/   # Locations, configurable categories, skills, sources, custom domains
│   │       ├── colleges/   # College & department registry
│   │       ├── students/   # Student profiles, skills/certs/experiences, bulk edit
│   │       ├── companies/  # Company profiles, multi-categories, multi-office locations
│   │       ├── hr/         # HR professionals, hiring roles
│   │       ├── candidates/ # Candidates, Job Openings, Training Programs
│   │       ├── imports/    # 10-step staging pipeline (ExcelJS, PapaParse, WhatsApp, JSON)
│   │       ├── verification/# Field/record verification, DNS MX check, Quality Dashboard, Fuzzy Dedup
│   │       ├── search/     # Recursive AND/OR Query AST + AI NL-to-Filter AST
│   │       ├── customers/  # Customer CRM & purchase history
│   │       ├── orders/     # Requirement scoping, quotation, payment, approval, Customer RLS portal
│   │       ├── exports/    # Custom column XLSX/CSV generator, SHA-256, Dataset_Metadata, traceability
│   │       └── analytics/  # Central dashboard KPIs, Student/HR/Company/Business reports, Audit logs
│   └── tests/acceptance.test.ts
├── frontend/               # Next.js 15 + React 19 + TypeScript + Tailwind CSS + Recharts + Playwright
│   ├── src/app/            # 13 Admin sections + isolated Customer Portal (/portal) + Login (/login)
│   └── tests/e2e.spec.ts   # Playwright end-to-end verification suite
├── docker-compose.yml
└── render.yaml
```

---

## Local Development Setup

### 1. Database Setup (PostgreSQL 16+)
Apply the DDL and seed data:
```bash
psql -U postgres -d dataintel -f database/schema.sql
psql -U postgres -d dataintel -f database/seed.sql
```
Or start the full stack with Docker Compose:
```bash
docker compose up --build
```

### 2. Backend (`backend/`)
```bash
cd backend
npm install
npx prisma generate
npx tsx prisma/seed.ts
npm run dev
```
- API Base: `http://localhost:8000/api/v1`
- Health Check: `http://localhost:8000/api/v1/health`
- Swagger UI: `http://localhost:8000/api/docs`

### 3. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
- Web App: `http://localhost:3000`

---

## Demo Accounts (Seeded)

| Role | Email | Password | Access Scope |
|---|---|---|---|
| Super Administrator | `admin@dataintel.local` | `Admin@12345` | Full access, approvals, exports, audit logs, users |
| Data Manager | `datamanager@dataintel.local` | `Manager@12345` | Bulk imports, validation, verification, dedup merges |
| Sales / CRM Team | `sales@dataintel.local` | `Sales@12345` | Masked PII, approved datasets, quotations, orders |
| Customer Portal | `customer@acmehire.com` | `Customer@12345` | Isolated `/portal` — own orders & purchased downloads only |

---

## Testing

- **Backend Integration & PRD Acceptance Suite:**
  ```bash
  cd backend
  npm test
  ```
- **Frontend Production Build & Typecheck:**
  ```bash
  cd frontend
  npm run build
  ```
- **Playwright E2E Tests:**
  ```bash
  cd frontend
  npx playwright test
  ```

---

## Deployment

- **Frontend (Vercel):** Set Root Directory to `frontend` and configure `INTERNAL_API_URL` / `NEXT_PUBLIC_API_URL` to your Render backend URL.
- **Backend (Render):** Set Root Directory to `backend`, Build Command `npm install && npx prisma generate && npm run build`, Start Command `npm start`, and attach managed PostgreSQL (`DATABASE_URL`), Redis (`REDIS_URL`), strong `JWT_SECRET`, and Amazon S3 credentials (`STORAGE_DRIVER=s3`, `S3_BUCKET`, `S3_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`).
