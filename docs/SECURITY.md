# Security Notes

The original audit
(`ReallifeEnterprises2424_Audit_Report.docx`) flagged the legacy app as
1.5/10 on security. This document tracks which issues are fixed in the
migration, which remain, and what's still required before production.

## Fixed in this delivery

| Audit issue                                       | Where it's fixed                                                  |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| **DB credentials hardcoded in source**            | `backend/src/config/index.js` reads from `.env`; `.env` is gitignored |
| **SQL injection via REPLACE-blacklist**           | Every query uses `mysql2.execute(sql, params)` — no string concat anywhere |
| **Plaintext admin passwords**                     | `bcryptjs` cost 12; legacy plaintext is auto-upgraded on first successful login (`auth.service.js`) |
| **Cookie `Secure` flag commented out**            | `auth.controller.js` sets `httpOnly: true`, `secure: COOKIE_SECURE`, `sameSite: COOKIE_SAME_SITE` from env |
| **Hardcoded `/kelaram/` cookie path**             | No path override at all; cookie defaults to current host          |
| **No CSRF protection on POST forms**              | API is JSON over bearer token — CSRF-immune by design (no auto-sent credentials except optional cookie, which is `SameSite=lax`) |
| **No rate limiting on login**                     | `express-rate-limit` 10/15min per IP on `/api/auth/login`         |
| **No XSS encoding**                               | React escapes by default; the only places to watch are `dangerouslySetInnerHTML` (none used) |
| **No CSP / clickjacking headers**                 | `helmet()` with defaults                                          |
| **No structured logging**                         | `pino-http` with redaction of `authorization`, `cookie`, `password` |
| **No audit trail of admin actions**               | `auditLog({ action, target })` middleware on all mutations        |
| **`server.ScriptTimeout = 10000` (10s) hiding slow queries** | Queries are visible in pino logs with timing; pool has connection limits |
| **Backup files (`Digiadspay.zip`, `*OLD.asp`) in webroot** | Migrated app is a separate folder; legacy webroot is not served by the new stack |

## Not yet addressed (do before production)

### Crypto webhooks

The original `Shedular/getcallback-USDT-fund.asp` and friends accept
unauthenticated callbacks and credit wallets based on a synchronous HTTP
fetch from `mlmwebtech.in`. **This is a fund-theft vector.** When porting
those endpoints (Stage 3), every callback handler MUST:

1. Verify an HMAC-SHA256 signature header against the
   `CRYPTO_WEBHOOK_SECRET` env var (timing-safe compare).
2. Be idempotent — process the same `(txid, amount)` tuple at most once,
   enforced by a unique key in a `webhook_events` ledger table.
3. Optional: IP-allowlist the upstream provider.

Sketch:

```js
import crypto from 'node:crypto';
import { config } from '../config/index.js';

export function verifyWebhook(req, _res, next) {
  const sig = req.headers['x-signature'] || '';
  const expected = crypto
    .createHmac('sha256', config.cryptoWebhookSecret)
    .update(req.rawBody)   // requires capturing rawBody in body parser
    .digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new UnauthorizedError('Invalid signature'));
  }
  next();
}
```

### Two-factor auth for admin

The admin role has full power over money flow. Add TOTP (e.g., `otpauth`
+ `qrcode`) on top of password before going live. Schema-wise: add a
`totp_secret VARCHAR(64)` column to `adminpwd` (this is one of the few
ALTER TABLEs that's worth it).

### MFA rate-limit & IP throttle

Rate-limit by `username` as well as IP — a single IP behind a NAT can
exhaust 10 attempts for everyone otherwise.

### KYC / AML pipeline

The audit flags the lack of an AML pipeline for crypto withdrawals. This
is a regulatory issue, not just a code issue. Discuss with legal before
any production push (RBI / SEBI / Direct Selling Guidelines 2021 /
Banning of Unregulated Deposit Schemes Act 2019).

### Secrets management

`.env` is fine for development. For production:

- Use the platform secret store (AWS Secrets Manager / GCP Secret Manager
  / HashiCorp Vault).
- Rotate `JWT_SECRET` on a schedule. When you rotate, support both old
  and new secrets in `requireAdmin` for the JWT TTL window.
- Restrict the MySQL user `reallife` to **no** `GRANT OPTION`,
  **no** `SUPER`, **no** `FILE` — just SELECT/INSERT/UPDATE/DELETE on
  `ReallifeEnterprises_DB.*`.

### Backups & disaster recovery

- Daily `mysqldump --single-transaction` to off-site storage.
- Test restore monthly. An untested backup is not a backup.

## Threat model summary

| Asset            | Threat                                              | Mitigation                                  |
| ---------------- | --------------------------------------------------- | ------------------------------------------- |
| Admin password   | Credential stuffing, phishing                       | bcrypt + rate limit + (TODO) TOTP           |
| Member PII       | Unauthenticated SELECT via SQL injection            | Parameterised queries; admin auth required  |
| Wallet balances  | Forged crypto callback crediting wallet             | (TODO) HMAC + idempotency on webhook port   |
| Audit trail      | Admin altering rows to cover fraud                  | Pino audit log shipped to immutable sink    |
| Source code      | Disclosure of secrets                               | `.env` gitignored; secrets in vault for prod|
| Browser session  | XSS-stolen token                                    | HttpOnly cookie; React auto-escaping        |

## Reporting issues

Internal: include a reproduction, severity estimate, and proposed fix
in your incident tracker. Do **not** open public issues for security
problems.
