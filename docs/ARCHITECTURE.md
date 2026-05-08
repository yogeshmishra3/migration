# Architecture

## Overview

The migrated system replaces a 224-file Classic ASP application with a
two-tier architecture:

```
┌──────────────────────┐    HTTPS / JSON      ┌──────────────────────┐
│  React 18 + Vite     │ ───────────────────▶ │  Node.js + Express   │
│  (admin SPA)         │   bearer JWT         │  (REST API)          │
│  port 5173           │ ◀─────────────────── │  port 4000           │
└──────────────────────┘                      └─────────┬────────────┘
                                                        │ mysql2 pool
                                                        ▼
                                              ┌──────────────────────┐
                                              │  MySQL 8             │
                                              │  ReallifeEnterprises │
                                              └──────────────────────┘

           ┌──────────────────────────────┐
           │  Crypto webhook handler      │  (Stage 3 — separate process or
           │  /api/webhooks/...           │   route group, HMAC verified)
           └──────────────────────────────┘
```

## Why this shape

- **No SSR.** The app is admin-only and behind login. Vite + SPA is the
  fastest path to ship and the cheapest to run.
- **JSON API, not server-rendered HTML.** Eliminates the entire CSRF
  attack surface that the original app was vulnerable to (no form posts).
- **JWT in `Authorization: Bearer` + HttpOnly cookie.** Bearer is canonical;
  the cookie is a fallback for browser navigation. Either works.
- **mysql2 with `pool.execute(sql, params)` only.** No string
  concatenation in any query. Identifiers are always literal strings in
  code.
- **Modules folder, not MVC folders.** Each business area
  (`auth/`, `dashboard/`, `members/`, …) owns its routes + controller +
  service in one place. New devs find everything for a feature in one
  directory.

## Request lifecycle

```
client request
  │
  ▼
helmet → cors → cookie-parser → JSON body parser → pino-http
  │
  ▼
routes/<module>/<module>.routes.js
  │   ├─ optional rate limiter
  │   ├─ validate(zodSchema, 'body'|'query'|'params')
  │   ├─ requireAdmin (JWT verify)
  │   └─ auditLog({ action, target })            ← only on mutations
  │
  ▼
controllers/<module>.controller.js  (HTTP layer)
  │
  ▼
services/<module>.service.js        (business logic + SQL)
  │
  ▼
db/pool.js  →  MySQL
```

Errors thrown anywhere in the chain are caught by `errorHandler` and
mapped to a uniform `{ error: { code, message, details? } }` JSON shape.

## Data layer principles

- **Schema is preserved 1:1.** Same table names, same column names, same
  PKs. Reports running against the database keep working.
- **No foreign keys exist in the source schema** (referential integrity
  was app-enforced in the original ASP). We do not add them — the
  callers may rely on lax referential semantics.
- **Identity columns become `AUTO_INCREMENT`.** PKs preserved.
- **`nvarchar` collapses to `VARCHAR` over `utf8mb4`.** Length divided by
  2 because SQL Server measures `nvarchar` length in bytes.
- **`datetime2(n)` → `DATETIME(n)`** with the same fractional precision.
- **Generated DDL lives at `migration/db/mysql_schema.sql`.**
  Re-run `node migration/db/convert_schema.js` to regenerate from the
  TSV dump.

## Auth model

There is one role: `admin`. The original system also used
`Session("ADMIN") = "xxX"` as a single boolean. JWT claims encode:

```json
{
  "sub": 1,                  // adminpwd.srno
  "username": "yourname",    // adminpwd.user_id
  "role": "admin",
  "type": null,              // adminpwd.type — second-level rights, optional
  "iss": "reallife-backend",
  "aud": "admin",
  "exp": ...
}
```

End-user (member) auth is **not** included — the legacy app's member
login lives in different `.asp` files and is out of scope until the
member-facing modules are ported.

## Audit logging

Every admin mutation (POST/PUT/DELETE on financial or member-state
endpoints) emits a structured pino log entry tagged `audit:<action>`
with the actor, IP, path, params, and (redacted) body. Production
deployments should pipe these to a long-retention sink such as
CloudWatch / Loki / OpenSearch.

## What is intentionally NOT here

- **No ORM.** `mysql2` directly. Hand-written SQL is faster, easier to
  audit for injection, and matches the style of the source app.
- **No migrations framework.** Schema is generated from the source DB
  one-shot; per-deployment changes live in numbered SQL files under
  `migration/db/migrations/` (folder created when first needed).
- **No tests yet.** Vitest scaffolding will be added when the first
  business-logic module (binary tree pairing) is migrated, since that's
  the first place where tests genuinely catch bugs.
- **No queues / workers.** Crypto callbacks and ROI scheduler will use
  a worker process in Stage 3. Until then everything is synchronous.
