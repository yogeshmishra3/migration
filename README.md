# Reallife Enterprises — Migration

Migration of the legacy Classic ASP / SQL Server application
(`@ReallifeEnterprises2424/`) to:

- **Frontend:** React 18 + Vite
- **Backend:** Node.js 18+ + Express 4
- **Database:** MySQL 8 (schema converted 1:1 from MS SQL Server)

## Repository layout

```
migration/
├── README.md                  ← you are here
├── backend/                   Node.js + Express API
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── server.js          process bootstrap
│       ├── app.js             Express composition
│       ├── config/            env loader
│       ├── db/pool.js         mysql2 pool, queryOne, withTransaction
│       ├── middleware/
│       │   ├── auth.js        JWT verify, signAdminToken, requireAdmin
│       │   ├── error.js       central error handler
│       │   └── audit.js       admin mutation log via pino
│       ├── utils/
│       │   ├── asyncHandler.js
│       │   ├── errors.js      AppError + UnauthorizedError + …
│       │   ├── validate.js    zod schema → middleware
│       │   └── password.js    bcrypt + legacy plaintext bridge
│       ├── modules/
│       │   ├── auth/          login, logout, me
│       │   ├── dashboard/     overview metrics + recent transactions
│       │   └── members/       list, get, block/unblock
│       └── scripts/
│           ├── check-db.js          row-count sanity check
│           └── hash-admin-password.js  one-shot bcrypt upgrade
├── frontend/                  React + Vite SPA
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx           bootstrap (React Query + Router + AuthProvider)
│       ├── App.jsx            route table
│       ├── styles.css         minimal system-font UI
│       ├── api/client.js      axios + bearer token interceptor
│       ├── auth/AuthContext.jsx
│       ├── routes/ProtectedRoute.jsx
│       ├── layouts/AdminLayout.jsx
│       └── pages/             LoginPage, DashboardPage, MembersPage
├── db/
│   ├── convert_schema.js      SQL Server → MySQL DDL converter
│   ├── export_data.ps1        bcp data export driver
│   ├── convert_data.js        TSV → MySQL INSERT script
│   ├── mysql_schema.sql       generated DDL (106 tables)
│   ├── mysql_seed.sql         generated seed data (18 non-empty tables)
│   └── data/                  per-table TSV exports
└── docs/
    ├── ARCHITECTURE.md
    ├── MIGRATION_PLAYBOOK.md
    ├── MODULE_INVENTORY.md
    ├── SETUP.md
    └── SECURITY.md
```

## Quick start

See [`docs/SETUP.md`](docs/SETUP.md). TL;DR:

```bash
# 1. Create the MySQL database and load schema + data
mysql -u root -p -e "CREATE DATABASE ReallifeEnterprises_DB CHARACTER SET utf8mb4;"
mysql -u root -p ReallifeEnterprises_DB < migration/db/mysql_schema.sql
mysql -u root -p ReallifeEnterprises_DB < migration/db/mysql_seed.sql

# 2. Backend
cd migration/backend
cp .env.example .env   # then edit DB_PASSWORD and JWT_SECRET
npm install
npm run db:check       # confirms tables exist
npm run db:hash-admin  # bcrypt-hash existing plaintext admin passwords
npm run dev            # http://localhost:4000

# 3. Frontend (separate terminal)
cd migration/frontend
npm install
npm run dev            # http://localhost:5173
```

Default admin credential is whatever was in `adminpwd` in your dump
(check `mysql_seed.sql` if unsure).

## What is covered in this delivery

- Complete schema migration (106 tables, all PKs and indexes preserved)
- Seed data for all 18 non-empty tables
- Working backend skeleton with auth, dashboard, members module
- Working React SPA with login + dashboard + member list/block
- Documentation for migrating the remaining ~30 functional modules

## What is NOT yet migrated

The legacy app contains 224 .asp files. This delivery includes:

| Module                              | Status     |
| ----------------------------------- | ---------- |
| Auth (admin login)                  | ✅ done    |
| Dashboard                           | ✅ done    |
| Members (list/search/block)         | ✅ done    |
| Settings                            | ✅ done    |
| KYC (list/approve/reject)           | ✅ done    |
| Fund requests (confirm/reject)      | ✅ done    |
| Withdrawals (accept/reject + bank join) | ✅ done |
| Bank details (CRUD per member)      | ✅ done    |
| Wallets (credit/debit/balance/ledger) | ✅ done  |
| Income reports (consolidated, 16 legacy files → 1 endpoint) | ✅ done |
| Donations                           | ✅ done    |
| PIN management (available/issued/requests/approve/reject) | ✅ done |
| Products (CRUD)                     | ✅ done    |
| Binary tree / payouts (deep)        | ⬜ pending |
| Series achievers / royalty          | ⬜ pending |
| Crypto callbacks (HMAC, idempotent) | ⬜ pending |
| Scheduler jobs (ROI, growth, level) | ⬜ pending |
| News / popups / mail / video        | ⬜ pending |
| Surveys / tasks                     | ⬜ pending |

The migration playbook (`docs/MIGRATION_PLAYBOOK.md`) describes the
exact recipe for porting each remaining `.asp` page.

## Security upgrades applied

These fix P0 issues from the audit (`ReallifeEnterprises2424_Audit_Report.docx`):

| Original                        | Replacement                                         |
| ------------------------------- | --------------------------------------------------- |
| `REPLACE()` SQL-injection blacklist | mysql2 parameterised queries everywhere         |
| Plaintext admin passwords       | bcrypt (cost 12), auto-upgrade on first login       |
| Hardcoded DB credentials in source | `.env` file, never committed                     |
| `Secure` cookie flag commented out | `Secure`, `HttpOnly`, `SameSite` enforced via env |
| No rate limiting                | `express-rate-limit` on `/api/auth/login`           |
| No CSRF protection on POST forms | JSON API + bearer token (CSRF-immune by design)    |
| No structured logs              | `pino` with redaction                               |
| No audit trail on admin actions | `auditLog()` middleware                             |
| Unauthenticated crypto callbacks | HMAC verification helper (used when callbacks ported) |

See `docs/SECURITY.md` for the full list and remaining items.
