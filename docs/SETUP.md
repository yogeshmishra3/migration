# Setup Guide

End-to-end instructions to get the migrated stack running on a fresh
machine.

## Prerequisites

| Tool      | Version        | Notes                                      |
| --------- | -------------- | ------------------------------------------ |
| Node.js   | 18 LTS or 20+  | Check: `node -v`                           |
| MySQL     | 8.0+           | InnoDB default. utf8mb4 default charset.   |
| Git       | any            | Source control                             |

Optional but recommended:

| Tool          | Purpose                                       |
| ------------- | --------------------------------------------- |
| MySQL Workbench / DBeaver | DB browsing                       |
| `httpie` or `curl`        | Smoke-testing API endpoints       |

## 1. Database

### 1a. Create the database

```bash
mysql -u root -p
```

```sql
CREATE DATABASE ReallifeEnterprises_DB
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'reallife'@'%' IDENTIFIED BY 'choose_a_strong_password';
GRANT ALL PRIVILEGES ON ReallifeEnterprises_DB.* TO 'reallife'@'%';
FLUSH PRIVILEGES;
```

### 1b. Load schema

```bash
mysql -u reallife -p ReallifeEnterprises_DB \
  < migration/db/mysql_schema.sql
```

This creates all 106 tables (drops first if they already exist).

### 1c. Load seed data

```bash
mysql -u reallife -p ReallifeEnterprises_DB \
  < migration/db/mysql_seed.sql
```

Loads the 18 non-empty tables exported from the SQL Server backup.

### 1d. Re-generating the schema/data dumps (only if you have the .bak)

If you receive a fresh SQL Server `.bak`:

```bash
# 1. Restore in SQL Server (see top of session for full restore commands)
sqlcmd -S .\MSSQLSERVER01 -E -Q "RESTORE DATABASE ..."

# 2. Re-export the schema TSV (run from project root)
sqlcmd -S .\MSSQLSERVER01 -E -i migration/_dumpschema.sql \
  -s "`t" -W -h -1 -o _schema_raw.tsv

# 3. Regenerate MySQL DDL
node migration/db/convert_schema.js

# 4. Re-export non-empty table data
powershell -ExecutionPolicy Bypass -File migration/db/export_data.ps1

# 5. Regenerate MySQL seed
node migration/db/convert_data.js
```

## 2. Backend

```bash
cd migration/backend
cp .env.example .env
```

Edit `.env`:

- `DB_PASSWORD` — set to whatever you used in step 1a
- `JWT_SECRET` — generate a fresh value:
  ```bash
  node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  ```
- `CORS_ORIGINS` — leave as `http://localhost:5173` for dev

Install and verify:

```bash
npm install
npm run db:check        # should print version + non-zero counts for key tables
```

Upgrade legacy plaintext admin passwords to bcrypt (one-shot, idempotent):

```bash
npm run db:hash-admin
```

Run the API:

```bash
npm run dev             # http://localhost:4000
```

Smoke test:

```bash
curl http://localhost:4000/health
# {"ok":true,"env":"development"}
```

## 3. Frontend

```bash
cd migration/frontend
npm install
npm run dev             # http://localhost:5173
```

Visit `http://localhost:5173`. You will be redirected to `/login`.

Sign in with the credentials from the legacy `adminpwd` table (the
`db:hash-admin` script preserves the same plaintext value as the new
hash, so the same password works).

## 4. Verifying it works

| Page             | What you should see                                       |
| ---------------- | --------------------------------------------------------- |
| `/login`         | Login form. Wrong creds → red error. Correct creds → `/`  |
| `/`              | Member counts, income totals, recent transactions table   |
| `/members`       | Searchable member table; Block button toggles `Entry.FLAG`|

If counts on `/` differ from the original `adminmenu.asp`, see
`docs/MIGRATION_PLAYBOOK.md` § "Translate the legacy quirks" — most
mismatches are timezone-related (`DateAdd("h", TimezoneOffset, Now)`
in the original).

## 5. Production deployment (sketch)

Detailed deployment is out of scope for this delivery, but the shape:

```
                  Internet
                     │ HTTPS (Let's Encrypt)
                     ▼
              ┌────────────┐
              │  Nginx     │  ← serves React build + reverse proxies /api
              └──────┬─────┘
              ┌──────┴───────────┐
              ▼                  ▼
        ┌──────────┐        ┌──────────┐
        │  Node    │        │  Node    │   pm2 / systemd; 2+ instances
        │  (API)   │        │  (API)   │   behind a load balancer
        └─────┬────┘        └────┬─────┘
              └────────┬─────────┘
                       ▼
                  ┌─────────┐
                  │  MySQL  │   single primary; add read-replica when traffic
                  └─────────┘   warrants it
```

- **Build the SPA:** `cd migration/frontend && npm run build` →
  serve `dist/` from Nginx.
- **Run the API:** `pm2 start migration/backend/src/server.js --name reallife-api -i max`.
- **Reverse proxy `/api/*`** from Nginx to `http://localhost:4000`.
- **Set production env vars:** `NODE_ENV=production`, `COOKIE_SECURE=true`,
  unique `JWT_SECRET`, real `CORS_ORIGINS=https://your-domain`.
- **Backups:** `mysqldump --single-transaction --routines` daily; off-site
  retention.

## 6. Common issues

| Symptom                                            | Cause                                              | Fix                                                       |
| -------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------- |
| `ECONNREFUSED 127.0.0.1:3306`                      | MySQL not running                                  | `sudo systemctl start mysql` / `brew services start mysql`|
| `Access denied for user 'reallife'@'localhost'`    | Wrong password / user not created                  | Re-run grant in 1a                                        |
| `Unknown database 'ReallifeEnterprises_DB'`        | Database not created                               | Step 1a                                                   |
| Tables exist but counts are 0                      | Seed not loaded                                    | Step 1c                                                   |
| Login returns 401 even with right password         | `db:hash-admin` not run yet                        | `npm run db:hash-admin`                                   |
| CORS error in browser                              | `CORS_ORIGINS` doesn't match Vite dev URL          | Edit `.env`, restart backend                              |
| Dashboard returns nothing on income metrics        | Source DB had zero rows in `BRTRANSACTION_BINARY` for those types | Expected — not a bug                          |
