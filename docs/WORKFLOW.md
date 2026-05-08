# Project Workflow — End-to-End Report

**Project:** Reallife Enterprises 2424 (admin back-office)
**Source:** Classic ASP / SQL Server (`@ReallifeEnterprises2424/`, 224 `.asp` files)
**Target:** React (Vite) + Node.js (Express) + MySQL 8
**Doc version:** 1.0 — written 2026-05-07

This document is the authoritative reference for what the system does,
who does it, which tables it touches, and where each piece lives in
the new stack. Read this before adding any new feature or migrating
any remaining `.asp` page.

---

## 0. Document scope

Covers:

- All business workflows visible in the legacy admin codebase
- Per-workflow data flow (which tables read / written, in what order)
- Per-workflow new-stack mapping (route + service + page)
- Background scheduler jobs and external integrations
- Known gaps where source code is missing or broken

Does **not** cover:

- The **member-facing public site** — that is a separate codebase that
  was not provided. The admin codebase only sees the side effects of
  member actions (rows appearing in `Entry`, `kyc`, `fundrequest`, etc.).
- The **B2C marketing front** — same caveat.

---

## 1. Critical findings before you read further

Three things came out of source review that materially affect the
workflow doc and any production rollout:

### 1.1 The income-calculation logic is missing from the dump

The scheduler scripts are one-line wrappers that call SQL Server
**stored procedures**:

| Script                       | Stored proc | Purpose (inferred)                  |
| ---------------------------- | ----------- | ------------------------------------ |
| `Shedular/Growth.asp`        | `SP_GROWTH` | Daily ROI distribution               |
| `Shedular/level.asp`         | `SP_LEVEL`  | Level-income calculation             |
| `Shedular/reward.asp`        | `SP_REWARDS`| Reward-income calculation            |
| `Shedular/TURNOVER.asp`      | (likely `SP_TURNOVER`) | Series turnover            |

The schema dump from `ReallifeEnterprises_DB.bak` contains **zero
stored procedures** (the `###PROCS###` section of `_schema_raw.tsv` is
empty). The actual income-formula logic — the most important business
logic in the entire platform — is therefore **not recoverable from the
backup we received**.

**What to do:** request a fresh `.bak` produced with
`SCRIPT BINDINGS WITH STORED PROCEDURES`, or extract the procs directly
via `SELECT OBJECT_DEFINITION(object_id) FROM sys.procedures` against
the live SQL Server. Without this, any port of `SP_GROWTH` /
`SP_LEVEL` / `SP_REWARDS` is guesswork.

### 1.2 `level.asp` is pointing at a different database

```vb
xCStr="Provider=SQLOLEDB;Data Source=92.205.23.113;...
xcstr=xcstr & "Initial Catalog=Odsexchange_DB;User ID=novalogindb;..."
gConn.open xCStr
qu="EXEC SP_LEVEL"
```

The scheduler that should compute level income for **this** project is
running `EXEC SP_LEVEL` against `Odsexchange_DB` on `92.205.23.113` —
a completely different database and server. This was almost certainly
copy-pasted from the unrelated *Odsexchange* project and never fixed.
Either (a) `SP_LEVEL` does not run for this project at all, (b) it
runs against the wrong DB and silently returns / fails, or (c) the
code we have is a leftover that was replaced in production by something
we don't see. The audit also flagged "the codebase has been copied
across deployments without cleanup" — this is one example.

### 1.3 The crypto "callback" is actually an unauthenticated poll

`Shedular/getcallback-USDT-fund.asp` polls **`https://mlmwebtech.in/@odsexchange4687/Shedular/trans_dtl.asp?input=<deposit_address>&Type=TRC20`**
and trusts the returned balance as the deposit amount. Issues:

1. The URL hardcodes another tenant (`@odsexchange4687`) — same copy-paste pattern as 1.2.
2. No HMAC, no IP allow-list, no signed payload — anyone who can poison
   that URL response credits any wallet they want.
3. The `commit_request12` row's `flag='Y'` is the only idempotency
   guard. If two scheduler invocations race on the same `srno`, double
   credit is theoretically possible (no `SELECT … FOR UPDATE`).

**Treat the legacy crypto deposit flow as a fund-theft vector.** The
new stack stops short of porting it deliberately — it must be redesigned
with HMAC + idempotency table + transactional credit before going live.
See `SECURITY.md` § "Crypto webhooks" for the recipe.

---

## 2. Actors and roles

| Actor             | Identity table | Role token       | What they do                                                       |
| ----------------- | -------------- | ---------------- | ------------------------------------------------------------------ |
| **Admin**         | `adminpwd`     | JWT `role=admin` | Reviews KYC / fund deposits / withdrawals; manages settings, products, PINs; reads income reports. **The only role exposed by this codebase.** |
| **Sub-admin**     | `adminpwd.type` (varchar)   | JWT `type` claim | Original system has multiple admin "types" (e.g. payout admin, KYC admin). The new stack carries `type` through but does not yet enforce per-type permissions — currently any admin can do any admin action. (Hardening item.) |
| **Member**        | `Entry`        | (member-side)    | Registers, completes KYC, deposits funds, buys PINs/packages, earns income on the binary tree, requests withdrawals. Not in this codebase. |
| **Sponsor / Placement** | `Entry.Spon_Code` / `Entry.Plac_Code` | (member-side)| Existing member who introduces a new member or accepts placement under their leg. Affects DIRECT/INDIRECT income calculations. |
| **Scheduler**     | OS cron        | (server only)    | Triggers ROI / level / reward / turnover stored procedures and the crypto poller on a fixed cadence. |
| **Crypto provider (external)** | `https://mlmwebtech.in/...` | (network) | The external balance-lookup service that the legacy crypto callback trusts. **Not authenticated.** |
| **UPI gateway (external)**     | `UPIGATEWAY` / `WEBUPIGATEWAY` tables | (network) | UPI payment-status polling (similar pattern to crypto callbacks). |

---

## 3. System map

```
                 ┌───────────────────────────────────────────────────┐
                 │  MEMBER-FACING SITE  (separate codebase)          │
                 │  signup • login • KYC upload • deposit form •     │
                 │  PIN purchase • dashboard • withdrawal request    │
                 └────────────┬──────────────────────────────────────┘
                              │ INSERTs into Entry, kyc, fundrequest,
                              │ DONATIONDTL, request_amount, etc.
                              ▼
              ┌───────────────────────────────────────┐
              │  MySQL 8 — ReallifeEnterprises_DB     │
              │  106 tables, no FKs (app-enforced)    │
              └───────────────────────┬───────────────┘
                                      ▲
                                      │ SELECT / UPDATE (parameterised)
              ┌───────────────────────┴───────────────┐
              │  Node.js + Express  (admin API)       │
              │  /api/auth /api/dashboard /api/members│
              │  /api/kyc /api/fund-requests /api/... │
              └───────────────────────┬───────────────┘
                                      │ JSON over JWT
                                      ▼
              ┌───────────────────────────────────────┐
              │  React 18 + Vite  (admin SPA)         │
              │  Login • Dashboard • Members • KYC •  │
              │  Fund Reqs • Withdrawals • Wallets •  │
              │  Income • Donations • PINs • Products │
              │  • Settings                           │
              └───────────────────────────────────────┘

              ┌───────────────────────────────────────┐
              │  Scheduler  (cron / pm2)              │
              │  daily ROI, level, reward, turnover   │
              │  + crypto deposit poller every N min  │
              └────────┬──────────────────────────────┘
                       │ INSERTs into BRTRANSACTION_BINARY,
                       │  BRTRANSACTION_WALLET, etc.
                       ▼
              (back into MySQL above)
```

---

## 4. End-to-end business workflows

Each workflow below follows the same template:

> **Trigger** — what initiates it
> **Actor** — who performs it
> **Steps** — ordered sequence with table writes
> **Tables touched** — which rows change
> **Legacy file(s)** — original `.asp` source
> **New endpoint(s)** — migrated REST surface
> **Frontend page** — React page (if any)
> **Status** — ✅ migrated / ⬜ pending / ⚠️ partial

---

### 4.1 Admin login & session

> **Trigger:** Admin enters username/password on the login page
> **Actor:** Admin
> **Status:** ✅ migrated

**Steps**

1. Admin POSTs `{ username, password }` to `POST /api/auth/login`.
2. Server `SELECT srno, user_id, pwd, type FROM adminpwd WHERE user_id = ? LIMIT 1`.
3. `bcrypt.compare(password, row.pwd)`. If the stored `pwd` is still
   plaintext (legacy data), constant-time-compare against plaintext, then
   transparently `UPDATE adminpwd SET pwd = <bcrypt(pw)> WHERE srno = ?`
   so subsequent logins use a hash. (No password reset required.)
4. Server signs JWT `{ sub: srno, username, role: 'admin', type }` and
   returns it (also sets it as an `HttpOnly` cookie).
5. SPA stores token in `localStorage` and routes to `/`.
6. Every subsequent API call sends `Authorization: Bearer <token>`;
   `requireAdmin` middleware verifies signature + audience.

**Tables touched:** `adminpwd` (read; possibly UPDATE on first hash upgrade)

**Legacy:** `index.asp` (login form + REPLACE-blacklist "protection" + plaintext compare + cookie path `/kelaram/`)
**New:** `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
**Frontend:** `pages/LoginPage.jsx`

**Security upgrades vs. legacy** (full list in `SECURITY.md`)

- Parameterised query replaces 30-line REPLACE-blacklist
- Bcrypt cost 12 replaces plaintext storage
- 10 attempts / 15 min / IP rate limit on `/login`
- `Secure`, `HttpOnly`, `SameSite=lax` cookie flags
- No more hardcoded `/kelaram/` path

---

### 4.2 Admin dashboard view

> **Trigger:** Admin lands on `/`
> **Actor:** Admin
> **Status:** ✅ migrated

**Steps**

1. SPA fires `GET /api/dashboard/overview` and `GET /api/dashboard/recent-transactions`.
2. Backend runs **13 aggregate queries in parallel**:

   | Metric                     | Source query                                                                |
   | -------------------------- | --------------------------------------------------------------------------- |
   | Total members              | `SELECT COUNT(username) FROM Entry`                                         |
   | Active members             | `SELECT COUNT(memb_code) FROM Entry WHERE authrised='G'`                    |
   | Pending members            | `SELECT COUNT(memb_code) FROM Entry WHERE authrised='R'`                    |
   | Total donations            | `SELECT IFNULL(SUM(AMOUNT),0) FROM DONATIONDTL`                             |
   | Direct income              | `SUM(DR) FROM BRTRANSACTION_BINARY WHERE trans_type='DIRECT' AND tdate<=CURDATE()` |
   | Indirect income            | … `trans_type='INDIRECT'` …                                                |
   | Extra direct income        | … `trans_type='EXTRADIRECT'` …                                             |
   | Extra indirect income      | … `trans_type='INDIRECTEXTRA'` …                                           |
   | Direct bonus               | … `trans_type='DIRECT_BONUS'` …                                            |
   | Indirect bonus             | … `trans_type='INDIRECT_BONUS'` …                                          |
   | Extra direct bonus         | … `trans_type='EXTRADIRECT_BONUS'` …                                       |
   | Extra indirect bonus       | … `trans_type='INDIRECTEXTRA_BONUS'` …                                     |
   | Total commission           | `SUM(amount) FROM request_amount WHERE flag <> 'R'`                         |

3. Recent transactions: `SELECT … FROM BRTRANSACTION_BINARY ORDER BY SRNO DESC LIMIT 15`.

**Tables touched:** `Entry`, `DONATIONDTL`, `BRTRANSACTION_BINARY`, `request_amount` (all reads)

**Legacy:** `adminmenu.asp` (sequential 13 ADO recordsets, ~600 lines)
**New:** `GET /api/dashboard/overview`, `GET /api/dashboard/recent-transactions`
**Frontend:** `pages/DashboardPage.jsx`

---

### 4.3 Member list, search, block / unblock

> **Trigger:** Admin opens Members page; clicks Block/Unblock
> **Actor:** Admin
> **Status:** ✅ migrated

**Steps (list)**

1. SPA → `GET /api/members?q=&status=&limit=100`.
2. `SELECT <curated 20-col projection> FROM Entry WHERE … ORDER BY memb_code DESC LIMIT ? OFFSET ?`.
3. Counts via `SELECT COUNT(*) FROM Entry WHERE …` for the same predicate.

**Steps (block toggle)**

1. SPA → `POST /api/members/:membCode/block { blocked: true|false, remark? }`.
2. `UPDATE Entry SET FLAG = ?, REMARK = COALESCE(?, REMARK) WHERE memb_code = ?`
   where `FLAG = 'B'` for blocked, `'U'` for unblocked (matches legacy semantics).
3. `auditLog({ action: 'member.block', target: 'Entry' })` writes a structured log.

**Tables touched:** `Entry` (read; UPDATE on toggle)

**Legacy:** `Adminmemberjoinrpt.asp` (list), `blockid.asp` / `blockidlist.asp` / `Unblockidlist.asp` / `saveblock.asp` (toggle)
**New:** `GET /api/members`, `GET /api/members/:membCode`, `POST /api/members/:membCode/block`
**Frontend:** `pages/MembersPage.jsx`

**Open items:** admin-side member edit (`adminedit_registration.asp`) is not yet a `PUT /api/members/:id`.

---

### 4.4 KYC verification

> **Trigger:** Member uploads a document via the public site → row inserted in `kyc` with `flagstatus='N'`. Admin opens the KYC page.
> **Actor:** Admin (review side); Member (submission side, separate codebase)
> **Status:** ✅ migrated (admin side)

**Submission (legacy, member-side, not in this codebase)**

```
INSERT INTO kyc (memb_code, type, photo|Adhar_card|pan_card|…, kyctdate, flagstatus)
VALUES (?, 'photo'|'adhar'|'pan'|'bank'|…, '<filename>', NOW(), 'N')
```

**Review steps**

1. SPA → `GET /api/kyc?type=photo|adhar|pan|…&limit=200`.
2. Backend runs:
   ```sql
   SELECT k.srno, k.memb_code, k.type, k.kyctdate, k.flagstatus,
          k.photo, k.Adhar_card, k.pan_card, …,
          e.username, e.Memb_Name AS memb_name
   FROM kyc k
   INNER JOIN Entry e ON e.memb_code = k.memb_code
   WHERE k.flagstatus = 'N' [AND k.type = ?]
   ORDER BY k.kyctdate DESC, k.srno DESC
   ```
3. Admin clicks **Approve** → `POST /api/kyc/:srno/approve` →
   `UPDATE kyc SET flagstatus='Y', kycremark=COALESCE(?, kycremark) WHERE srno=?`.
4. Admin clicks **Reject** with reason → `POST /api/kyc/:srno/reject` →
   `UPDATE kyc SET flagstatus='R', kycremark=COALESCE(?, kycremark) WHERE srno=?`.
5. Each mutation hits `auditLog({ action: 'kyc.{approve,reject}', target: 'kyc' })`.

**Tables touched:** `kyc` (read + UPDATE), `Entry` (read for join)

**Legacy:** `kyc_request.asp` (had three near-identical loops for photo/adhar/pan), `photoaccept.asp`, `photoreject.asp`, `VerifyFlag.asp`, `UpdateFlag.asp`
**New:** `GET /api/kyc`, `POST /api/kyc/:srno/approve`, `POST /api/kyc/:srno/reject`
**Frontend:** `pages/KycPage.jsx`

**Refactor wins:** three near-identical `.asp` blocks collapsed into one endpoint with `?type=`; legacy `Upload_support_m.asp` (file upload) intentionally left to the member-side codebase.

**Pending:** physical document storage. The legacy stored only the filename in `kyc.photo` / `kyc.Adhar_card` etc. and served from `../view/kyc/<filename>`. The new stack does not yet implement file serving; you'll want either (a) a `/api/kyc/:srno/file/:kind` proxy endpoint that streams from disk / S3, or (b) signed URLs.

---

### 4.5 Bank / wallet details

> **Trigger:** Admin opens member's bank tab; admin can also CRUD records on a member's behalf.
> **Actor:** Admin (member can also self-edit on the member-side site)
> **Status:** ✅ migrated

**Steps (read)**

1. `GET /api/bank/by-member/:membCode` →
   `SELECT srno, ac_name, ac_no, bk_name, bk_branch, bk_ifsc, debit_card_no, btc_ac, eth_ac, trx_ac, ac_type, FLAG, ttime FROM bankdtl WHERE memb_code=? ORDER BY srno DESC`.

**Steps (create/update/delete)**

| Action  | Endpoint                            | SQL                                                                                            |
| ------- | ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| Create  | `POST /api/bank/by-member/:membCode`| `INSERT INTO bankdtl (memb_code, ttime, …) VALUES (?, NOW(), …)`                              |
| Update  | `PUT /api/bank/:srno`               | `UPDATE bankdtl SET … WHERE srno = ?`                                                          |
| Delete  | `DELETE /api/bank/:srno`            | `DELETE FROM bankdtl WHERE srno = ?`                                                           |

All mutations audited.

**Tables touched:** `bankdtl`

**Legacy:** `bankdtl.asp`, `savebankdtl.asp`, `adminedit_bank.asp`, `admineditafterbank.asp`, `DeleteBank.asp`, `DeleteBankDtl.asp`, `bitcoindtl.asp`, `savebitcoindtl.asp`
**New:** `bank.routes.js` — five endpoints
**Frontend:** `pages/BankDetailsPage.jsx`

---

### 4.6 Fund deposit (UPI / Bank — manual confirmation)

> **Trigger:** Member submits a fund-deposit request via the public site (UPI ID, bank transfer, or USDT/TRX/BTC tx id with screenshot). Admin sees pending requests.
> **Actor:** Admin (review); Member (submission, separate codebase)
> **Status:** ✅ migrated (admin side)

**Submission (member-side, legacy)**

```
INSERT INTO fundrequest
  (memb_code, bk_name, ac_no, sender_name, Amount, payment_method,
   Description, rpath /* receipt path */, Quantity, tdate,
   flagstatus /* '' or 'N' = pending */, UTR, UPIADD, ratetype,
   Transaction_id, SAVETYPE)
VALUES (…)
```

**Review steps**

1. SPA → `GET /api/fund-requests?status=pending&currency=&dateFrom=&dateTo=&q=`.
2. Backend joins `fundrequest f` ↔ `Entry e ON e.memb_code = f.memb_code`,
   filtered by `flagstatus IS NULL OR flagstatus IN ('', 'N')`.
3. Admin clicks **Confirm** → `POST /api/fund-requests/:srno/confirm` →
   `UPDATE fundrequest SET flagstatus='Y', remark=COALESCE(?, remark) WHERE srno=?`.
4. Admin clicks **Reject** → `POST /api/fund-requests/:srno/reject` →
   `UPDATE fundrequest SET flagstatus='R', remark=COALESCE(?, remark) WHERE srno=?`.

**Important behavioural gap from the legacy app**

The original `confirmfundrequestrptNEW.asp` only updated `fundrequest.flagstatus`.
A separate manual flow (`addfundwallet.asp` / `addfundwallet-income.asp` / `addfundworkwallet-income.asp`)
was used to credit the member's wallet. **The two are not transactionally
linked** — admin had to remember to do both. The migrated `confirm`
endpoint preserves this 1:1 (no automatic wallet credit). If you want
the safer "approve → atomic wallet credit" flow, extend the service to
wrap both in `withTransaction`.

**Tables touched:** `fundrequest` (read + UPDATE), `Entry` (read for join)

**Legacy:** `Fundrequestrpt.asp`, `Fundrequestusdtrpt.asp`, `confirmfundrequestrpt.asp`, `confirmfundrequestrptNEW.asp`, `confirmfundrequestusdtrpt.asp`, `Rejectfundrequestrpt.asp`, `Rejectfundrequestusdtrpt.asp`, `add-fund-upi-rpt.asp`, `addfundrpt.asp`
**New:** `GET /api/fund-requests`, `POST /api/fund-requests/:srno/{confirm,reject}`
**Frontend:** `pages/FundRequestsPage.jsx`

---

### 4.7 Crypto deposit (USDT / TRX / BTC — automatic via poller)

> **Trigger:** Cron / scheduler runs `Shedular/getcallback-USDT-fund.asp` every N minutes.
> **Actor:** Scheduler
> **Status:** ⬜ deliberately not yet migrated — see warning §1.3

**Legacy steps** (annotated, since this is the one workflow we're refusing to mechanically replicate)

1. `SELECT TOP 20 * FROM commit_request12 WHERE flag='N' AND type='USDT' ORDER BY srno DESC`
   — pending deposit-address watchers.
2. For each pending row, `Msxml2.XMLHTTP.GET https://mlmwebtech.in/@odsexchange4687/Shedular/trans_dtl.asp?input=<deposit_ac>&Type=TRC20`
   and **trust** the returned balance number.
3. If `balance > 0`:
   - `UPDATE commit_request12 SET confirm_date=NOW(), flag='Y' WHERE srno=?`
   - `INSERT INTO BRTRANSACTION_WALLET (memb_code, dr=0, cr=balance, trans_type='USDT', remark='BY AUTO DEPOSIT', flag='Y', deposit_ac, …)`
4. Same shape exists for `getcallback-TRX-fund.asp` and `getcallback-TRX.asp`.

**Why it's not migrated yet**

- No HMAC signature on the upstream URL → forgery
- No idempotency key (txid) → if the upstream returns balance > 0 twice across runs, double-credit
- Hardcoded URL points at a DIFFERENT tenant (`@odsexchange4687`)
- `Msxml2.XMLHTTP` is synchronous and blocks the entire scheduler

**The right re-implementation** (sketched in `SECURITY.md`)

```
POST /api/webhooks/crypto/deposit         (HMAC-protected)
  body: { address, txid, amount, currency, blockHeight }
service:
  withTransaction(conn => {
    INSERT INTO webhook_events (provider, txid, …) -- UNIQUE(provider, txid)
    UPDATE commit_request12 SET flag='Y' WHERE deposit_ac=? AND flag='N'
    INSERT INTO BRTRANSACTION_WALLET (memb_code, cr=amount, trans_type, …)
  })
```

…requires a one-row-add (`webhook_events`) which is the only schema
change recommended for security. Until that lands, do not enable the
legacy poller in production.

**Tables touched (legacy):** `commit_request12` (read + UPDATE), `BRTRANSACTION_WALLET` (INSERT)

**Legacy:** `Shedular/getcallback-USDT-fund.asp`, `getcallback-USDT-fund1.asp`, `getcallback-USDT-fund2.asp`, `getcallback-TRX-fund.asp`, `getcallback-TRX-fund-temp.asp`, `getcallback-TRX-fund-temp1.asp`, `getcallback-TRX.asp`, `Shedular/trans_dtl.asp`, `Shedular/aspJSON1.17.asp`
**New:** ⬜ pending. To live in `backend/src/jobs/crypto-poller.js` + `backend/src/modules/webhooks/`.

---

### 4.8 Wallet credit / debit (manual admin action)

> **Trigger:** Admin manually credits or debits a member's wallet — typically after confirming a fund deposit, or to apply a bonus / penalty.
> **Actor:** Admin
> **Status:** ✅ migrated (with safety upgrade)

**Three wallets in the legacy system**

| Wallet kind                           | Backing table                       | Used for                                                         |
| ------------------------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| **Fund** (cash / deposit)             | `BRTRANSACTION_WALLET`              | Member's deposited / withdrawable cash                            |
| **Income** (binary + level + ROI)     | `BRTRANSACTION`                     | Earnings; spendable on PIN purchase or transferable to bank       |
| **Work / Repurchase**                 | `BRTRANSACTION_REPURCHASE_WALLET`   | Forced-repurchase pool to keep member "active" (legacy MLM term)  |

Each is a ledger: `INSERT` rows with `dr` (debit) or `cr` (credit), `trans_type`,
`remark`, and `flag='Y'` for active. Balance = `SUM(cr) − SUM(dr)`.

**Steps**

1. Admin opens Wallets page, enters member code, picks wallet, amount, remark.
2. **Credit:** `POST /api/wallets/credit { wallet, memberCode, amount, remark }` →
   `INSERT INTO <table> (memb_code, tdate, ttime, dr=0, cr=amount, trans_type='CREDIT_<KIND>', remark, flag='Y')`.
3. **Debit:** `POST /api/wallets/debit { … }` →
   first checks current balance via `SUM(cr) − SUM(dr) WHERE flag='Y'`,
   refuses with `409 insufficient_funds` if `bal < amount`,
   otherwise `INSERT … (dr=amount, cr=0, trans_type='DEBIT_<KIND>', …)`.
4. Read endpoints: `GET /api/wallets/balance/:memberCode` (returns all three), `GET /api/wallets/ledger?wallet=…&memberCode=…`.

**Important safety upgrade**

The legacy `deductfundwallet.asp` did **not** check sufficient balance before
the debit insert — admins could overdraw a member to negative. The new
stack rejects such debits with HTTP 409 by default. Override via a separate
endpoint if you intentionally need to allow negatives (none requested yet).

**Tables touched:** `BRTRANSACTION_WALLET` / `BRTRANSACTION` / `BRTRANSACTION_REPURCHASE_WALLET` (read for balance + INSERT for ledger entry); `Entry` (existence check)

**Legacy:** `addfundwallet.asp`, `addfundwallet-income.asp`, `addfundwallet-income-BRBINARY.asp`, `addfundworkwallet-income.asp`, `deductfundwallet.asp`, `deductfundwallet-income.asp`, `deductfundworkwallet-income.asp`, `cash_wallet.asp`, `income_wallet.asp`
**New:** `POST /api/wallets/credit`, `POST /api/wallets/debit`, `GET /api/wallets/balance/:memberCode`, `GET /api/wallets/ledger`
**Frontend:** `pages/WalletsPage.jsx`

---

### 4.9 PIN purchase / issuance

> **Trigger:** Member submits a PIN-purchase request via member-side site → row in `PINDATA_REQ`. Admin verifies payment and issues PINs.
> **Actor:** Admin (issuance); Member (request, separate codebase)
> **Status:** ✅ migrated (admin side)

**Domain background**

A "PIN" in this MLM model is a one-time activation code attached to a
specific product/package (e.g. `prod_code='B'` = ₹10,500 plan). To
*activate* a member or upgrade their plan, somebody has to spend a PIN.
PINs can be issued by admin against a request, generated for free (e.g.
`directpingenrate.asp`), or transferred between members (`PINTRANSFER`).

**Steps (review pending requests)**

1. `GET /api/pins/requests?verified=pending` → returns rows from `PINDATA_REQ`
   where `P_VARIFY` is null/empty/`N`.
2. Admin checks the bank/UTR details captured in the request, then:
   - **Approve:** `POST /api/pins/requests/:srno/approve` →
     `UPDATE PINDATA_REQ SET P_VARIFY='Y', P_VARIFY_DATE=NOW() WHERE SRNO=?`.
   - **Reject:** `POST /api/pins/requests/:srno/reject` →
     `UPDATE PINDATA_REQ SET P_VARIFY='R', P_VARIFY_DATE=NOW() WHERE SRNO=?`.

**Steps (browse available / issued)**

- `GET /api/pins/available` → `PINDATA WHERE MEMB_CODE=0 OR freeID='Y'`
- `GET /api/pins/issued?memberCode=` → `PINDATA WHERE MEMB_CODE<>0 AND (freeID IS NULL OR freeID<>'Y')`
- `DELETE /api/pins/:srno` → `DELETE FROM PINDATA WHERE SRNO=?` (preserves legacy `deletepin.asp`)

**Pending sub-flows**

- *Bulk-generate PINs against a verified request* — legacy
  `directpingenrate.asp` does this. Not yet in the new stack; would be
  a transaction that:
  1. Reads the approved `PINDATA_REQ`,
  2. Loops `PINNOS` times inserting into `PINDATA` with `MEMB_CODE=0` initially,
  3. Inserts a row in `pinwallet` for the member's available pool.
- *PIN-to-PIN transfer* — legacy `PINTRANSFER` table is unused in the migrated stack.

**Tables touched:** `PINDATA`, `PINDATA_REQ`. (Pending: `PINMAST`, `PINTRANSFER`, `pinwallet`.)

**Legacy:** `Availablepin.asp`, `pin_issue_rept.asp`, `pin_request_rpt.asp`, `userpinbox.asp`, `directpingenrate.asp`, `directpingenrate1.asp`, `deletepin.asp`, `savedeletepin.asp`
**New:** `GET /api/pins/{available,issued,requests}`, `POST /api/pins/requests/:srno/{approve,reject}`, `DELETE /api/pins/:srno`
**Frontend:** `pages/PinsPage.jsx`

---

### 4.10 Investment / commitment

> **Trigger:** A member uses funds to commit to an investment plan (typically by spending a PIN or directly from the fund wallet).
> **Actor:** Member (commit); Admin (review pending; manage cancellations)
> **Status:** ⬜ admin review pending; donations read-side migrated

**Domain background**

`DONATIONDTL` is the central "investment commitment" ledger despite its
name (the system uses MLM-friendly terms like "donation"). Each row is
one investment by `memb_code` for `amount` at `INTPER` (interest %) for
`intdays` days, paid out daily as ROI.

Variants:

| Table                     | Purpose                                     |
| ------------------------- | ------------------------------------------- |
| `DONATIONDTL`             | Live commitments                             |
| `DONATIONDTL1`            | Older / backup copy (likely dead)            |
| `DONATIONDTL_TASK`        | Commitments tied to task earnings            |
| `COMMIT_REQUEST`, `COMMIT_REQUEST_INV`, `COMMIT_REQUEST12`, `COMMIT_ETN_REQUEST` | Pending commitment requests (different payment rails) |

**Steps (legacy)**

1. Member submits commitment via `investment_req.asp` →
   `INSERT INTO COMMIT_REQUEST_INV (…)`.
2. Admin reviews via `getunconfirmcommitments.asp`.
3. Confirm → `INSERT INTO DONATIONDTL (memb_code, amount, INTPER, intdays, …)`
   + `INSERT INTO BRTRANSACTION_WALLET (dr=amount, …)` to debit fund wallet.
4. Cancel → `cancelcommitmentform.asp` / `cancelcommitmentupdate.asp` →
   `UPDATE DONATIONDTL SET stop_flag='Y'`.
5. Reports: `commitment_repots_*.asp` (7 variants for cash / profit / Doller / Doller_API / Doller_PIN / Doller_WALLET).

**Status in new stack**

- ✅ `GET /api/donations` returns the read-side (status / date / member filter, with row-count + sum).
- ⬜ Admin confirm / cancel endpoints not yet built.
- ⬜ The seven `commitment_repots_*.asp` variants would collapse into one `GET /api/commitments?currency=…&type=…` endpoint.

**Tables touched:** `DONATIONDTL`, `COMMIT_REQUEST*`, `BRTRANSACTION_WALLET`

**Legacy:** `donatehelpadmin.asp`, `donationreq.asp`, `getunconfirmcommitments.asp`, `cancelcommitmentform.asp`, `cancelcommitmentupdate.asp`, `commitment_repots_*.asp`, `addfamilyshoppingfund.asp`, `debitfamilyshoppingfund.asp`
**New:** `GET /api/donations` (partial)
**Frontend:** `pages/DonationsPage.jsx` (read-side)

---

### 4.11 Binary tree placement & pairing

> **Trigger:** New member registered → placed under sponsor's left or right leg. Each new placement updates pair counts.
> **Actor:** Member (registration); Scheduler (pair-closing)
> **Status:** ⬜ deep migration pending — read-side data already accessible via raw queries

**Schema model**

| Column / table                | Meaning                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `Entry.Spon_Code`             | Sponsor (the member who introduced this one — drives DIRECT income)                      |
| `Entry.Plac_Code`             | Placement parent on the binary tree (may differ from sponsor; drives binary-pair income) |
| `Entry.Place`                 | `'L'` or `'R'` — which leg under `Plac_Code`                                             |
| `Entry.MPOSITION`             | Tree position string (some installs use this for fast traversal)                         |
| `PAIRDTL` (888 rows in dump)  | One row per "pair" formed: `MEMB_CODE`, `PLEFT`, `PRIGHT`, `LEVEL_NO`, point values      |
| `AMTPAIRDTL`, `AMTPAIRDTL_LEVEL` | Derived pair amounts at each level                                                    |
| `Binary_Income` (table)       | Calculated payouts per pair × member × payout-cycle                                      |
| `Monthpayout` (2 rows)        | Monthly aggregates                                                                       |

**Pairing logic (legacy, in `SP_GROWTH` / `matchingclosing.asp` — code missing, see §1.1)**

The general MLM pattern is: at each closing run, for each member,
`pairsThisRun = MIN(unpaired_left_pv, unpaired_right_pv)`,
`commission = pairsThisRun × Setting.Binary_perc`, capped by
`Setting.Capping × member.Reg_Amt`. Any unpaid carry-forward stays in
the legs for the next closing. The exact formula in this project lives
in `SP_GROWTH` and is **not** in the dump.

**Status in new stack**

- ⬜ No tree visualization yet (`binaryrpt.asp` not migrated).
- ⬜ No port of `SP_GROWTH` / `matchingclosing.asp` (blocked on §1.1).
- ✅ Income reports against `BRTRANSACTION_BINARY` are accessible via the
  consolidated income endpoint.

**Tables touched:** `Entry`, `PAIRDTL`, `AMTPAIRDTL`, `AMTPAIRDTL_LEVEL`, `Binary_Income`, `Monthpayout`

**Legacy:** `binaryrpt.asp`, `matchingclosing.asp`, `Shedular/Growth.asp` (`EXEC SP_GROWTH`)
**New:** ⬜ pending
**Frontend:** ⬜ pending

---

### 4.12 Income generation (multi-stream)

> **Trigger:** Either real-time (when a referral pairs) or batch (scheduler runs daily ROI / level / reward / turnover).
> **Actor:** Scheduler (mostly); some real-time inserts on registration
> **Status:** ✅ read-side migrated (consolidated income module); ⬜ generation logic blocked on missing stored procs

**Income types observed in `BRTRANSACTION_BINARY.trans_type`**

| trans_type            | Stream                         | Triggered by                                       | Legacy report file                                 |
| --------------------- | ------------------------------ | -------------------------------------------------- | -------------------------------------------------- |
| `DIRECT`              | Direct sponsorship             | New downline registration (per `Spon_Code`)         | `directincrpt.asp`                                  |
| `INDIRECT`            | Indirect sponsorship           | New downline N levels deep                          | `Indirectincrpt.asp`                                |
| `EXTRADIRECT`         | Extra direct                   | Plan-tier multiplier on direct                      | `Exdirectincrpt.asp`                                |
| `INDIRECTEXTRA`       | Extra indirect                 | Plan-tier multiplier on indirect                    | `ExIndirectincrpt.asp`                              |
| `DIRECT_BONUS`        | Direct bonus                   | Plan / promotion bonus                              | `directBNrpt.asp`                                   |
| `INDIRECT_BONUS`      | Indirect bonus                 | Plan / promotion bonus                              | `IndirectBNrpt.asp`                                 |
| `EXTRADIRECT_BONUS`   | Extra direct bonus             | Same                                                | `ExdirectBNrpt.asp`                                 |
| `INDIRECTEXTRA_BONUS` | Extra indirect bonus           | Same                                                | `ExIndirectBNrpt.asp`                               |
| `LEVEL`               | Level commission (1 to N)      | `SP_LEVEL` (broken — see §1.2)                      | `levelincrpt.asp`                                   |
| `LEVELROI`            | Level on ROI                   | `SP_LEVEL` variant                                  | `levelroiincrpt.asp`                                |
| `PASSIVE`             | Passive income                 | `SP_LEVEL` variant                                  | `passiveincrpt.asp`                                 |
| `PROMPTLEVEL`         | Prompt-level bonus             | `SP_LEVEL` variant                                  | `promtlevelincrpt.asp`                              |
| `REWARD`              | Reward income (rank achievers) | `SP_REWARDS`                                        | `rewardincomerpt.asp`, `rewardinc-rpt-dtl.asp`      |
| `SPINNER`             | Spinner-game income            | Member spins → `INSERT BRTRANSACTION_BINARY (trans_type='SPINNER', …)` | `SpinnerInc.asp`        |
| `ROI`, `ROI+BOOSTER`  | Daily ROI on commitments       | `SP_GROWTH`                                         | `roirpt.asp`                                        |
| `SERIES1` … `SERIES8` | Per-series turnover income     | `SP_TURNOVER` (likely)                              | `series1-inc-rpt.asp` … `series8-inc-rpt.asp`       |
| `BINARY`              | Pair commission                | `SP_GROWTH` (matching close)                        | `binaryrpt.asp`                                     |

**Read-side (migrated)**

- `GET /api/income/types` — enumerates the 24 supported keys
- `GET /api/income?type=…&dateFrom=…&dateTo=…&memberCode=…` — returns rows + total count + `SUM(DR)` in one call
- `GET /api/income/member/:memberCode/summary` — per-member breakdown grouped by `trans_type` (drives `TotalEarningrpt.asp` shape)

**Generation side (pending)**

- All driven by stored procedures we don't have. The new stack would re-implement these as Node cron jobs (`backend/src/jobs/`). Until the procs are recovered, the safest path is:
  1. **Read-only mode in production** for the new stack (UI works, no income recalculation).
  2. Continue to run the legacy schedulers against the live DB for income generation.
  3. Plan Stage 4 = port the procs once recovered, then disable the legacy schedulers.

**Tables touched:** `BRTRANSACTION_BINARY` (read for reports; INSERT in legacy generation), `Setting` (read for percentages), `LEVELMAST` (read for level commissions)

**Legacy:** the 24+ report `.asp` files listed above + the four scheduler scripts
**New:** `GET /api/income/*` (read-side)
**Frontend:** `pages/IncomePage.jsx`

---

### 4.13 Withdrawal request & payout

> **Trigger:** Member requests a withdrawal from income wallet via member-side site → row in `request_amount` with `flag='N'`. Admin reviews and processes.
> **Actor:** Member (request); Admin (process)
> **Status:** ✅ migrated (admin side, with row-level locking + transactional update)

**Submission (member-side, legacy)**

```
INSERT INTO request_amount
  (memb_code, tdate, amount, req_type /* BANK | UPI | USDT | TRX | BTC */,
   account_name, bankac, bankname, bankbranch, ifs_code, micr_code, btcac,
   pan_no, withdtype, WTYPE, KYCSTATUS, flag='N')
```

Withdrawal request also pulls TDS/processing/transport-charge values from
`Setting` and pre-fills `procressing`, `TDS`, `TDSWITHOUTPAN`, `TRANSPORTCHRG`,
`payableamt` (= amount − all charges).

**Review + accept**

1. SPA → `GET /api/withdrawals?status=pending`.
2. Backend joins `request_amount r ↔ Entry e ↔ bankdtl b` so the admin sees:
   amount, payable, TDS, processing, member name, KYC status, plus the
   member's saved bank A/c name / number / IFSC in one row.
3. Admin clicks **Accept** with `paidAmount` (defaults to requested `amount`),
   optional `transHash`, and remark.
4. Backend opens a transaction:
   ```sql
   SELECT srno, flag, amount FROM request_amount WHERE srno = ? FOR UPDATE
   -- guard: refuse if flag='Y' (idempotent) or flag='R' (wrong state)
   UPDATE request_amount
     SET flag='Y', flag_date=NOW(),
         amountx=?,                  -- actual paid amount
         remark1=COALESCE(?, remark1),
         trans_hash=COALESCE(?, trans_hash)
     WHERE srno=?
   COMMIT
   ```
5. Audit log emitted with `action='withdrawal.accept'`.

**Reject**

1. SPA → `POST /api/withdrawals/:srno/reject { remark }`.
2. Same `SELECT … FOR UPDATE` guard.
3. `UPDATE request_amount SET flag='R', flag_date=NOW(), remark1=COALESCE(?, remark1) WHERE srno=?`.

**Important behavioural gap from the legacy app**

`ACCEPTrequest.asp` did not roll back the `BRTRANSACTION` debit if the
external bank/crypto transfer actually failed — there was no separate
"mark as paid" step. The new endpoint preserves that single-step flow,
but you should add an `EXTERNAL_TRANSFER_PENDING` intermediate state
once a real payment provider is integrated.

**Tables touched:** `request_amount` (read + UPDATE), `Entry` + `bankdtl` (read for join)

**Legacy:** `payoutadmin.asp`, `payoutadmin2.asp`, `payout2.asp`, `ACCEPTrequest.asp`, `rejectrequest.asp`, `AcceptedRpt.asp`, `RejectedRpt.asp`, `saveaccept123.asp`, `saveacceptusdt123.asp`, `savereject123.asp`, `savereject1234.asp`, `saverejectusdt123.asp`, `monthwisepayout.asp`
**New:** `GET /api/withdrawals`, `POST /api/withdrawals/:srno/{accept,reject}`
**Frontend:** `pages/WithdrawalsPage.jsx`

---

### 4.14 Settings management

> **Trigger:** Admin edits global config (ROI %, capping, royalty levels, coin rates, TDS %, processing charge, etc.).
> **Actor:** Admin
> **Status:** ✅ migrated

**Steps**

1. SPA → `GET /api/settings`.
2. Backend `SELECT <19 curated columns> FROM Setting ORDER BY srno ASC LIMIT 1`.
3. Admin edits values, hits Save.
4. SPA → `PUT /api/settings { roi: '3', Capping: 200, … }`.
5. Backend builds a parameterised `UPDATE Setting SET <known editable cols> = ?, … WHERE srno = (SELECT MIN(srno) FROM Setting)`.

**Editable subset enforced server-side** (so an admin can't trojan in arbitrary columns from the request body):
`roi`, `BTC_FLAG`, `WITH_FLAG`, `Capping`, `Referral_perc`, `Binary_perc`,
`Quick_dep_bonus`, `Quick_dep_hours`, `Royalty1..6`, `COINRATE`,
`sellcoinrate`, `TDSPAN`, `TDSWOPAN`, `ProcessingChrg`. (Add more keys
to `EDITABLE` in `settings.service.js` as needed.)

**Tables touched:** `Setting`

**Legacy:** `setROI.asp`, `setCharges.asp`, `setProcessingChrg.asp`, `setTranspotationChrgs.asp`, `setcoinrate.asp`, `set_director.asp`, `set-withdrawal.asp`
**New:** `GET /api/settings`, `PUT /api/settings`
**Frontend:** `pages/SettingsPage.jsx`

---

### 4.15 Products / packages

> **Trigger:** Admin manages product / package definitions (used by the PIN system).
> **Actor:** Admin
> **Status:** ✅ migrated

**Steps**

| Action  | Endpoint                  | SQL                                                                              |
| ------- | ------------------------- | -------------------------------------------------------------------------------- |
| List    | `GET /api/products`       | `SELECT <8 cols> FROM Product ORDER BY prod_code ASC`                            |
| Create  | `POST /api/products`      | `INSERT INTO Product (prod_code, product, prod_cost, …, tdate) VALUES (…, NOW())`|
| Update  | `PUT /api/products/:code` | `UPDATE Product SET … WHERE prod_code = ?`                                       |
| Delete  | `DELETE /api/products/:code` | `DELETE FROM Product WHERE prod_code = ?`                                     |

**Tables touched:** `Product`

**Legacy:** `productmanagement.asp`
**New:** `products.routes.js`
**Frontend:** `pages/ProductsPage.jsx`

---

### 4.16 Audit / monitoring

> **Trigger:** Every admin mutation on a financial / member-state endpoint.
> **Actor:** System
> **Status:** ✅ implemented

**Mechanism**

Every mutating route has `auditLog({ action, target })` middleware
between validation and the controller call:

```
auditLog({ action: 'withdrawal.accept', target: 'request_amount' })
```

This emits a structured pino entry:

```json
{
  "level": 30,
  "time": "...",
  "audit": true,
  "action": "withdrawal.accept",
  "target": "request_amount",
  "actor": "<admin username>",
  "ip": "10.0.0.1",
  "method": "POST",
  "path": "/api/withdrawals/123/accept",
  "params": { "srno": "123" },
  "body": { "paidAmount": 100, "remark": "ok", "transHash": "[redacted]" },
  "msg": "audit:withdrawal.accept"
}
```

Production should pipe pino output to an immutable sink (CloudWatch /
Loki / OpenSearch) — never to the local DB, since an admin who can edit
business data could also tamper with co-located audit rows.

**No legacy equivalent existed.**

---

## 5. Data flow per table category

The 106 tables map cleanly onto seven functional areas. This is the
quick-reference for "if I touch table X, which workflows do I affect?"

### 5.1 Identity & access

| Table       | Read by                       | Written by                                |
| ----------- | ----------------------------- | ----------------------------------------- |
| `adminpwd`  | Auth login                    | Auth login (bcrypt upgrade), admin password change (legacy `adminpwd.asp`, not yet migrated) |
| `Entry`     | Almost every read endpoint    | Member-side registration (separate codebase); Admin block/unblock; Admin edit (pending) |
| `Setting`   | Dashboard, Settings, withdrawal request charge calc, ROI scheduler, level scheduler | Admin save in `PUT /api/settings` |

### 5.2 KYC / bank

| Table                | Read by                         | Written by                                                     |
| -------------------- | ------------------------------- | -------------------------------------------------------------- |
| `kyc`                | KYC review listing              | Member-side upload; Admin approve/reject                        |
| `bankdtl`            | Withdrawal listing (join);  bank tab | Admin CRUD; member-side bank-details form                  |
| `bankdtl_receipt`    | (legacy `banksubmit.asp`)       | Member-side receipt upload (not yet migrated)                  |

### 5.3 Wallets & ledgers

| Table                              | Read by                              | Written by                                              |
| ---------------------------------- | ------------------------------------ | ------------------------------------------------------- |
| `BRTRANSACTION_WALLET`             | Wallets balance / ledger; cash report | Admin credit/debit; legacy crypto poller; legacy fund-confirm flow |
| `BRTRANSACTION`                    | Wallets balance / ledger             | Admin credit/debit; income scheduler                     |
| `BRTRANSACTION_REPURCHASE_WALLET`  | Wallets balance / ledger             | Admin credit/debit; repurchase plan logic                |
| `BRTRANSACTION_BINARY`             | Dashboard aggregates; income reports | `SP_GROWTH` (binary pair payout); `SP_LEVEL`/`SP_REWARDS`/`SP_TURNOVER` (other streams) |
| `BRTRANSACTION_DIRECT`, `BRTRANSACTION_BONUS`, `BRTRANSACTION_COIN`, `BRTRANSACTION_TASK`, `BRTRANSACTION_BID`, `BRTRANSACTION_REJOINING` | Specialised reports (legacy) | Specialised income flows (mostly empty in the dump) |

### 5.4 Money movement (in / out)

| Table                | Read by                              | Written by                                              |
| -------------------- | ------------------------------------ | ------------------------------------------------------- |
| `fundrequest`        | Fund-requests listing                | Member-side deposit form; Admin confirm/reject (UPDATE)  |
| `request_amount`     | Withdrawals listing; dashboard commission total | Member-side withdrawal form; Admin accept/reject |
| `commit_request12`   | Crypto poller                        | Member-side deposit-address watcher (separate codebase) |
| `UPIGATEWAY`, `WEBUPIGATEWAY` | Legacy UPI report             | UPI gateway callbacks (not migrated)                    |
| `Pay_Transfer`       | (legacy peer-transfer report, empty) | Peer transfer flow (not migrated)                       |
| `Zozo_Wallet_Transfer`| (legacy report, empty)               | Wallet transfer flow (not migrated)                    |

### 5.5 Investment / commitment

| Table                | Read by                              | Written by                                              |
| -------------------- | ------------------------------------ | ------------------------------------------------------- |
| `DONATIONDTL`        | Donations report; ROI scheduler input | Member-side commitment confirmation; Admin cancel       |
| `COMMIT_REQUEST`, `COMMIT_REQUEST_INV`, `COMMIT_ETN_REQUEST` | Pending commitment review | Member-side commit submission                  |
| `CHECKNUMBER`, `helpdata`, `closingdtl` | (legacy reports, mostly empty) | (legacy logic) |

### 5.6 Binary tree

| Table                              | Read by                              | Written by                                              |
| ---------------------------------- | ------------------------------------ | ------------------------------------------------------- |
| `PAIRDTL`                          | Pair report; matching close          | New-member registration; matching scheduler             |
| `AMTPAIRDTL`, `AMTPAIRDTL_LEVEL`   | Pair-amount reports                  | `SP_GROWTH`                                              |
| `Binary_Income`                    | Binary report                        | `SP_GROWTH` (each closing run inserts payouts)           |
| `Monthpayout`                      | Monthly payout summary               | `SP_GROWTH` (monthly aggregate)                          |
| `single_leg`, `single_leg_pln`     | Single-leg plan reports              | (legacy logic)                                           |

### 5.7 PINs / packages

| Table              | Read by                              | Written by                                              |
| ------------------ | ------------------------------------ | ------------------------------------------------------- |
| `PINDATA`          | Available / issued / member's box     | Admin generation; member spend                          |
| `PINDATA_REQ`      | Pending PIN-purchase requests        | Member-side PIN purchase; Admin approve/reject          |
| `PINMAST`, `PINREQUEST_DATA`, `PINTRANSFER`, `pinwallet`, `deletepinbox` | Specialised PIN flows | Same |
| `Product`, `Package_Details` | Product picker            | Admin CRUD via `/api/products` (Product table only)     |
| `ProductDelivery`  | Delivery report                      | Admin product-delivery entry (not migrated)             |

### 5.8 Achievers, ranks, series

| Table              | Read by                              | Written by                                              |
| ------------------ | ------------------------------------ | ------------------------------------------------------- |
| `DIRECT_ACHIVER`   | Direct-achiever reports              | `SP_REWARDS`                                             |
| `RANK_ACHIVER`, `rank_status` | Rank reports             | `SP_REWARDS`                                             |
| `SERIES_ACHIVER`   | Series-achiever report               | `SP_TURNOVER`                                            |
| `LEVELMAST`, `LEVELMAST_AD`, `LEVELMAST_PASSIVE`, `LEVELMAST_REWARD`, `LEVELMAST_SERIES`, `LEVELMAST1`, `LEVELMAST2` | Level-commission lookup | Admin level-config (not yet migrated) |
| `REFERRAL_INCOME`  | Referral report                      | Real-time on registration                                |

### 5.9 Activity / engagement (currently empty in dump)

| Table              | Purpose                                                        |
| ------------------ | -------------------------------------------------------------- |
| `Biddtl`, `Biddtl_Monthly`, `Biddtl_Weekly` | Auctions / bidding engine             |
| `spinner`, `SpinValue`, `WINNERTABLE`       | Spinner game                          |
| `TaskNumber`, `TaskNumber1`, `TaskNumber2`, `TaskNumber3`, `RandomNumber`, `RandomSize` | Daily task / number-pick game |
| `VIDEOTBL`, `VIEWADDTBL` | Video / ad-viewing reward engine                         |
| `popup`, `news`, `newsouter` | Member-facing notifications                          |
| `sendmails`, `usermails`, `UserMailDtl`, `sms` | Outbound messaging              |

These are documented for completeness but not in the migration scope.

### 5.10 Reference

| Table              | Read by                              | Written by                                              |
| ------------------ | ------------------------------------ | ------------------------------------------------------- |
| `country_iso` (325 rows) | Country dropdowns               | Seed data; rarely changed                                |
| `cities`, `states`, `countries` (empty in dump) | Geo lookups | Seed data                                              |
| `EnrollmentForm`   | New-member enrollment template       | Admin form template (not migrated)                       |

### 5.11 Logs

| Table              | Purpose                                                        |
| ------------------ | -------------------------------------------------------------- |
| `ErrorLog` (98 rows) | Legacy error sink (raw exception messages)                   |

The new stack does **not** write here — it uses pino. `ErrorLog` is preserved for historical inspection only.

---

## 6. Scheduled background jobs

Five scripts in `Shedular/` represent the legacy job catalog. Most are
one-line stored-proc calls. **All are blocked on §1.1 (missing procs)
or §1.2 (wrong DB).**

| Legacy script                   | Calls                  | Cadence (inferred)  | Status in new stack |
| ------------------------------- | ---------------------- | ------------------- | ------------------- |
| `Shedular/Growth.asp`           | `EXEC SP_GROWTH`       | Daily (ROI close)   | ⬜ — needs SP_GROWTH source |
| `Shedular/level.asp`            | `EXEC SP_LEVEL` (against wrong DB!) | Daily (level income) | ⬜ — needs SP_LEVEL source AND fixed DB |
| `Shedular/reward.asp`           | `EXEC SP_REWARDS`      | Daily (rewards)     | ⬜ — needs SP_REWARDS source |
| `Shedular/TURNOVER.asp`         | (turnover proc)        | Weekly / monthly?   | ⬜ — needs proc source |
| `Shedular/insertads.asp`        | (custom logic)         | Hourly?             | ⬜ |
| `Shedular/removeaddress.asp`    | (cleanup script)       | Daily?              | ⬜ |
| `Shedular/getcallback-USDT-fund.asp` | External poll → wallet credit | Every N min | ⬜ — see §1.3, must redesign as HMAC webhook |
| `Shedular/getcallback-TRX-*.asp`     | External poll → wallet credit | Every N min | ⬜ — same |
| `Shedular/getcallback-USDT-fund1.asp`, `…2.asp`, `…-temp.asp`, `…-temp1.asp` | Variants | Same | ⚠️ likely duplicates; confirm before migrating |
| `Shedular/aspJSON1.17.asp`, `Shedular/confi.asp` | ASP helpers | n/a | 💀 not needed |
| `Shedular/trans_dtl.asp`        | The external endpoint that the polls call! | n/a | 💀 — this is the **external service contract**, redesign it too |

**Migration plan for jobs**

1. Recover the four stored procs from the live SQL Server (run `SELECT OBJECT_DEFINITION(object_id) FROM sys.procedures` and ship the result).
2. Translate them to either (a) Node.js cron jobs in `backend/src/jobs/` or (b) MySQL stored procedures called from those jobs.
3. Add a `job_runs` table (`job_name`, `started_at`, `finished_at`, `status`, `rows_processed`, `error`) so each run is auditable.
4. Replace the crypto poller with the HMAC webhook described in §4.7.

---

## 7. External integrations

| Integration                | Purpose                                | Direction        | Auth              | Status                                    |
| -------------------------- | -------------------------------------- | ---------------- | ----------------- | ----------------------------------------- |
| `mlmwebtech.in/@odsexchange4687/Shedular/trans_dtl.asp` | Crypto balance lookup | Outbound HTTP GET | **None** | ⛔ broken-by-design (see §1.3) |
| UPI gateway (table-only)   | UPI deposit confirmation               | Inbound webhook  | (legacy: weak)    | ⬜ not migrated                            |
| BTCAPI/                    | PHP package for BTC RPC (in legacy webroot) | Outbound RPC | RPC creds in php config | 💀 replace with Node BTC client          |
| SMTP / SMS                 | Outbound member messaging              | Outbound         | (provider creds)  | ⬜ not migrated                            |

**No external integration is currently active in the new stack.** All
inbound webhook endpoints will live under `/api/webhooks/*` once
implemented, with HMAC verification on every route.

---

## 8. Legacy → new mapping (master table)

For each top-level workflow, the canonical legacy file → new endpoint:

| Workflow              | Canonical legacy file          | New endpoint                                                | Status |
| --------------------- | ------------------------------ | ----------------------------------------------------------- | ------ |
| Admin login           | `index.asp`                    | `POST /api/auth/login`                                      | ✅     |
| Admin logout          | `logout.asp`                   | `POST /api/auth/logout`                                     | ✅     |
| Dashboard             | `adminmenu.asp`                | `GET /api/dashboard/overview` + `/recent-transactions`      | ✅     |
| Member list           | `Adminmemberjoinrpt.asp`       | `GET /api/members`                                          | ✅     |
| Member block          | `blockid.asp`                  | `POST /api/members/:id/block`                               | ✅     |
| Member edit           | `adminedit_registration.asp`   | `PUT /api/members/:id`                                      | ⬜     |
| KYC review            | `kyc_request.asp`              | `GET /api/kyc?type=…`                                       | ✅     |
| KYC approve / reject  | `photoaccept.asp` / `photoreject.asp` | `POST /api/kyc/:srno/{approve,reject}`               | ✅     |
| Bank list             | `bankdtl.asp`                  | `GET /api/bank/by-member/:id`                               | ✅     |
| Bank save / delete    | `savebankdtl.asp` / `DeleteBank.asp` | `POST/PUT/DELETE /api/bank/…`                         | ✅     |
| Fund requests         | `Fundrequestrpt.asp`           | `GET /api/fund-requests`                                    | ✅     |
| Fund confirm / reject | `confirmfundrequestrptNEW.asp` / `Rejectfundrequestrpt.asp` | `POST /api/fund-requests/:srno/{confirm,reject}` | ✅ |
| Crypto deposit poll   | `Shedular/getcallback-USDT-fund.asp` | `POST /api/webhooks/crypto/deposit` (HMAC)            | ⬜ (security blocker) |
| Wallet credit         | `addfundwallet.asp`            | `POST /api/wallets/credit`                                  | ✅     |
| Wallet debit          | `deductfundwallet.asp`         | `POST /api/wallets/debit` (with sufficient-balance check)   | ✅     |
| Wallet balance        | (computed via SUM)             | `GET /api/wallets/balance/:memberCode`                      | ✅     |
| Wallet ledger         | `cash_wallet.asp` / `income_wallet.asp` | `GET /api/wallets/ledger`                          | ✅     |
| PIN available         | `Availablepin.asp`             | `GET /api/pins/available`                                   | ✅     |
| PIN issued            | `pin_issue_rept.asp`           | `GET /api/pins/issued`                                      | ✅     |
| PIN requests          | `pin_request_rpt.asp`          | `GET /api/pins/requests`                                    | ✅     |
| PIN approve / reject  | (legacy `directpingenrate.asp` flow) | `POST /api/pins/requests/:srno/{approve,reject}`     | ✅     |
| PIN delete            | `deletepin.asp`                | `DELETE /api/pins/:srno`                                    | ✅     |
| PIN bulk-generation   | `directpingenrate.asp`         | `POST /api/pins/generate` (transactional)                   | ⬜     |
| Investment commit     | `investment_req.asp`           | `POST /api/commitments`                                     | ⬜     |
| Investment confirm    | `getunconfirmcommitments.asp` (review) | `POST /api/commitments/:id/confirm`                 | ⬜     |
| Investment cancel     | `cancelcommitmentupdate.asp`   | `POST /api/commitments/:id/cancel`                          | ⬜     |
| Donations report      | `donatehelpadmin.asp` (read)   | `GET /api/donations`                                        | ✅     |
| Income reports (×24)  | `directincrpt.asp` … `series8-inc-rpt.asp` | `GET /api/income?type=…`                          | ✅     |
| Income summary        | `TotalEarningrpt.asp`          | `GET /api/income/member/:id/summary`                        | ✅     |
| Withdrawals listing   | `payoutadmin.asp`              | `GET /api/withdrawals`                                      | ✅     |
| Withdrawal accept     | `ACCEPTrequest.asp`            | `POST /api/withdrawals/:srno/accept`                        | ✅     |
| Withdrawal reject     | `rejectrequest.asp`            | `POST /api/withdrawals/:srno/reject`                        | ✅     |
| Settings (ROI etc.)   | `setROI.asp` + 6 siblings      | `GET/PUT /api/settings`                                     | ✅     |
| Products              | `productmanagement.asp`        | `GET/POST/PUT/DELETE /api/products`                         | ✅     |
| Product delivery      | `AddProductDelivery.asp`       | `POST /api/product-delivery`                                | ⬜     |
| Binary tree report    | `binaryrpt.asp`                | `GET /api/binary/tree?root=…`                               | ⬜     |
| Matching close        | `matchingclosing.asp`          | Cron job `jobs/binary-close.js` (needs SP_GROWTH source)     | ⬜     |
| ROI scheduler         | `Shedular/Growth.asp`          | Cron job `jobs/roi.js`                                      | ⬜     |
| Level scheduler       | `Shedular/level.asp`           | Cron job `jobs/level.js`                                    | ⬜     |
| Reward scheduler      | `Shedular/reward.asp`          | Cron job `jobs/reward.js`                                   | ⬜     |
| Turnover scheduler    | `Shedular/TURNOVER.asp`        | Cron job `jobs/turnover.js`                                 | ⬜     |
| News / popups         | `newslist.asp` etc.            | `GET/POST /api/news`                                        | ⬜     |
| Outbound mail         | `sendmail.asp`                 | `POST /api/notifications/email`                             | ⬜     |
| Surveys / tasks       | `requestquesallsurvey*.asp`    | `GET /api/surveys`                                          | ⬜     |
| Audit trail           | (none in legacy)               | `auditLog()` middleware on all mutations                    | ✅     |

---

## 9. Workflow gaps and decisions

### 9.1 Decisions baked into the migrated stack

1. **Schema preserved 1:1.** All 106 table names, column names, and PKs match
   the source. Reports running against the database keep working unchanged.
2. **No foreign keys added.** The original schema enforces referential
   integrity in app code; we kept that semantic so we don't break loaders.
3. **JSON API + JWT, no server-rendered HTML.** Eliminates CSRF entirely.
4. **Parameterised queries everywhere.** Any patch that introduces string
   concatenation in SQL must be rejected in code review.
5. **Bcrypt auto-upgrade on login**, not forced password reset — same
   passwords work, future logins use a hash.
6. **Audit log to pino**, not to a DB table — a malicious admin who can
   write to `Setting` cannot also wipe their own audit trail.
7. **Wallet debits enforce balance ≥ amount** (legacy didn't). Override
   only if the product team explicitly requires negative-balance debits.
8. **Refactoring opportunities collapsed.** 16+ income reports → 1
   endpoint with `?type=`; 7 commitment reports → 1 endpoint planned;
   8 series-N report files → 1 endpoint with `?level=`. Saves ongoing
   maintenance cost.

### 9.2 Open gaps that block production

| Gap                                            | Impact                                                       | Action                                                |
| ---------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------- |
| `SP_GROWTH`, `SP_LEVEL`, `SP_REWARDS`, `SP_TURNOVER` source missing | Cannot generate income; reports show only what's already in `BRTRANSACTION_BINARY` | Recover procs from live DB (§1.1) |
| `level.asp` points at wrong DB                 | Level income may not have been computed for this project at all | Confirm with ops which DB actually runs the procs    |
| Crypto poller is a fund-theft vector           | Can't enable in production                                   | Re-implement as HMAC webhook + idempotency table (§4.7) |
| Per-admin role permissions not enforced        | Any admin can do any action (including financial)            | Map `adminpwd.type` → role enum + per-route role check |
| File storage for KYC documents not wired       | Approve/reject works but admin can't view the document        | Add `/api/kyc/:srno/file/:kind` proxy or signed URL    |
| 2FA for admin not implemented                  | Single password protects all financial operations            | Add TOTP column + verify step (`SECURITY.md`)         |
| AML / KYC pipeline for crypto withdrawals      | Regulatory exposure (audit flagged RBI / SEBI / DSG / BUDS Act) | Legal-side question; not a code change alone        |
| `BTCAPI/` PHP folder                           | Mixed runtimes; PHP code in webroot                          | Replace with Node BTC RPC client; remove folder       |
| `Digiadspay.zip` in webroot                    | Source-code leak risk                                         | Delete file (it's gitignored already)                 |

### 9.3 Things to NOT replicate from legacy

- The REPLACE-blacklist "SQL injection protection" — gone.
- `Server.ScriptTimeout = 10000` (10-second slow-query tolerance) — gone; proper indexing and pagination instead.
- Hardcoded `/kelaram/` cookie path — gone.
- Hardcoded external URLs (`mlmwebtech.in/@odsexchange4687/`) — gone; secrets/URLs in `.env`.
- Plaintext password storage — gone (bcrypt).
- Recordset-per-page (5–10 ADO objects opened/closed in each request) — replaced with pooled connections + parallel queries.
- The 8 series-N report copies / 5 survey-N copies / 7 commitment-report copies — collapsed into single parameterised endpoints.

---

## 10. Reading the rest of the docs

- **`README.md`** — quick start, repo layout, status snapshot.
- **`SETUP.md`** — install MySQL, schema, seed, run backend, run frontend.
- **`ARCHITECTURE.md`** — request lifecycle, data layer principles.
- **`MIGRATION_PLAYBOOK.md`** — exact recipe for porting any remaining `.asp` file (Steps 0–6).
- **`MODULE_INVENTORY.md`** — every legacy file mapped, with status flag and target endpoint.
- **`SECURITY.md`** — what's fixed vs. what's still required before production.
- **WORKFLOW.md** — this file.

---

*— End of workflow report —*
