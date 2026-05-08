# Reallife Enterprises 2424 — Complete Project Documentation

> **Audience:** Owner / business team / client briefings.
> **Language:** Hindi-English mixed for readability.
> **Date prepared:** 2026-05-07.

---

## 1. Project kya hai (One-line)

**Reallife Enterprises 2424** ek **MLM (Multi-Level Marketing) + crypto-earning platform** hai jisme members binary tree me join hote hain, ROI / level income / bonus kamaate hain multi-currency wallets me (INR/UPI/BTC/USDT/TRX), aur withdrawal request submit karke admin se paisa nikalwa sakte hain.

Project me **do alag systems** hain:

| Side | URL pattern (legacy) | Kaam |
|------|---------------------|------|
| **Member-side** | `/login.asp`, `/dashboard.asp` etc. | Member khud register / login / income dekhe / fund deposit / withdrawal request |
| **Admin-side** | `/admin/*.asp` (224 files) | Admin members manage kare, KYC approve, withdrawals process, PIN issue, settings change |

> Jo migration ho rahi hai vo **admin-side** hai. Member-side abhi pending hai (separate codebase).

---

## 2. Business model — paisa kahan se aur kahan jaata hai

### Money flow (input)
1. **New member joins** with a Sponsor (referrer) and Placement (binary position L/R)
2. Member buys an **e-PIN** worth ₹X (or pays directly) — ye "enrollment" maani jaati hai
3. Ya phir member **donation** karta hai (USDT/BTC/INR) — Donation tables me record hota hai
4. Member ka paisa company ke account / wallet me jaata hai

### Money flow (output — income generation)
Member ko niche ke types ka income milta hai automatically (scheduler chalta hai daily):

| Income Type | Kaise milta hai |
|---|---|
| **Direct Income** | Apne sponsor ko commission |
| **Indirect Income** | Sponsor ke sponsor ko (level 2+) |
| **Extra Direct / Indirect** | Bonus rates |
| **Direct Bonus / Indirect Bonus** | Volume-based bonus |
| **Level Income** | 5-15 levels deep, har level pe small % |
| **Pair Income (Binary)** | L:R pair match ho to fixed amount |
| **ROI / Growth Income** | Daily fixed % on investment (Ponzi-style) |
| **Royalty Income** | Top achievers ko monthly cut |
| **Bonanza Income** | Special promotional bonuses |
| **Series Achievers (1-8)** | Series goals achieve karne pe lump sum |
| **Reward / Rank Income** | Rank achieve karne pe one-time reward |
| **Real Time Income** | Live commission jab koi neeche join kare |

> Total **24 different income types** hain (legacy `BRTRANSACTION_BINARY.trans_type` me).

### Money flow (withdrawal)
1. Member apni "income wallet" se withdrawal request banata hai (`request_amount` table)
2. Admin dashboard pe pending request dikhta hai
3. Admin **Confirm** karta hai → bank transfer / crypto transfer hota hai → flag = 'Y' (paid)
4. Ya admin **Reject** kar sakta hai → flag = 'R'

---

## 3. Member ka pura journey

```
1. Sponsor link / referral se aana
2. Registration form bharna (Sponsor Code, Placement, Personal info, Bank details)
3. Payment / e-PIN se enrollment activate karna
4. KYC documents upload karna (PAN, Aadhaar, Bank proof)
5. Admin KYC approve karega
6. Binary tree me placement ho jaayega (L/R)
7. Daily income generate hone lagega (scheduler chalega)
8. Income wallet me amount accumulate hoga
9. Member withdrawal request submit kar sakta hai (min ₹500 ya configured limit)
10. Admin verify + transfer
11. Pair income / level income chalu rahega jab tak member active hai
```

---

## 4. Income Types — har ek detail me

### 4.1 Direct Income
- **Trigger:** Aapke direct sponsored member kuch buy kare ya enroll kare
- **Calculation:** `enrolment_amount × DIRECT_RATE%` (Setting table me rate hai)
- **Frequency:** Real-time (immediately on enrollment)
- **Where stored:** `BRTRANSACTION_BINARY` with `trans_type = 'DIRECT'`

### 4.2 Indirect Income
- **Trigger:** Aapke sponsor ke sponsor (i.e. aap level-2 sponsor ho), and so on
- **Levels:** Usually 5–15 deep depending on plan
- **Storage:** `trans_type = 'INDIRECT'` ya `'BRTRANSACTION_LEVEL'`

### 4.3 Pair / Binary Matching Income
- **Trigger:** Daily binary close ke time (`SP_GROWTH` / `SP_LEVEL` stored procs)
- **Logic:** L-leg aur R-leg ka business compare hota hai. Min(L, R) × MATCHING_RATE = pair income.
- **Carry forward:** Higher leg ka extra business next day ke liye saved hota hai.
- **Storage:** `PAIRDTL` (888 rows in dump) + `AMTPAIRDTL`

### 4.4 ROI / Growth Income
- **Trigger:** Daily ya monthly scheduled job
- **Logic:** Active investment × DAILY_PERCENT% — har din member ke wallet me credit
- **Capping:** Usually **1.5x to 3x** of original investment (after that ROI band ho jaata hai)
- **Stored proc:** `SP_GROWTH` (jo abhi missing hai legacy backup me)

### 4.5 Level Income
- **Trigger:** Daily / weekly / monthly close
- **Levels:** Configured in `LEVELMAST`, `LEVELMAST1`, `LEVELMAST2`, `LEVELMAST_PASSIVE`, `LEVELMAST_REWARD`, `LEVELMAST_SERIES`, `LEVELMAST_AD`
- **Per-level rates:** Different % for level 1, 2, 3, ... 15 each
- **Stored proc:** `SP_LEVEL` (missing in dump)

### 4.6 Royalty / Series / Rank Income
- **Eligibility:** Member ke neeche specific number of pairs / business turnover
- **Triggers:** Scheduled job (`SP_REWARDS`, `SP_TURNOVER`)
- **Tables:** `RANK_ACHIVER`, `SERIES_ACHIVER`, `DIRECT_ACHIVER`

---

## 5. Wallet system

Member ke 3 wallets hote hain:

| Wallet | Kya hai | Fund kahan se | Use kahan |
|---|---|---|---|
| **Fund Wallet** | Member ne deposit kiya hua paisa | Direct deposit / crypto callback | New enrollments / re-investment |
| **Income Wallet** | Income credits | All 24 income types se | Withdrawal requests |
| **Work / Re-purchase Wallet** | Re-purchase / shopping ke liye | Capping ka excess + bonus | Product purchase |

**Tables:**
- `BRTRANSACTION` — Fund wallet ledger
- `BRTRANSACTION_BINARY` — Income wallet ledger
- `BRTRANSACTION_WALLET` / `BRTRANSACTION_REPURCHASE_WALLET` — Work wallet
- Each row me `DR` (debit), `CR` (credit), `TRANS_TYPE`, `MEMB_CODE`, `TDATE`

**Balance calculation:**
```sql
SELECT SUM(CR) - SUM(DR) AS balance
FROM BRTRANSACTION_BINARY
WHERE MEMB_CODE = ? AND flag = 'Y'
```

---

## 6. PIN system (e-PIN)

E-PINs ek **alphanumeric coupon** hai jo new member ka enrollment activate karta hai.

### Flow:
1. Admin **PIN issue** karta hai (`PINDATA` table) — generated random codes
2. Existing member **PIN purchase request** banata hai (`PINDATA_REQ` table) — payment proof attach karke
3. Admin **PIN request approve** karta hai → PIN issued to member's PIN box
4. Member uss PIN ko share karta hai with new joinee (or himself uses for self-enrollment)
5. New joinee PIN enter karta hai during registration
6. PIN consumed ho jaata hai → enrollment activated

### Admin screens:
- **Pin Issue** — bulk generation
- **Pin Issue Report** — kab kab PINs issue hue
- **Pin Available** — kitne unused
- **User Pin Box** — kis member ke pass kitne PINs hain
- **E-Pin Booking Form Report** — purchase requests
- **Accepted / Rejected E-Pin Booking** — status-wise filter
- **Pin Delete From Pin Box** — admin can revoke

### Tables:
- `PINDATA` (112 rows) — issued PINs
- `PINDATA_REQ` — purchase requests
- `PINMAST` — PIN master / templates
- `PINTRANSFER` — PIN transfers between members
- `DELETEPINBOX` — audit log of revoked PINs
- `PINREQUEST_DATA` — request details

---

## 7. KYC flow

Compliance ke liye each member ko KYC submit karna padta hai before withdrawal.

### Steps:
1. Member uploads:
   - **PAN card** image
   - **Aadhaar card** image
   - **Bank passbook / cheque** image
2. Admin opens **KYC pending list** (`/api/kyc?status=pending`)
3. Admin reviews documents → **Approve** or **Reject**
4. On approve: `Entry.verify_flag = 'Y'`, `Entry.M_Status = 'Y'`
5. Withdrawal eligibility unlock ho jaati hai

### Tables:
- `kyc` — KYC records, document paths, status
- `Entry.verify_flag`, `Entry.M_Status`, `Entry.KYCSTATUS`

### KYC types:
- Personal KYC (PAN/Aadhaar)
- Bank KYC (account verification via small test deposit)

---

## 8. Donations / Investments

Members **donate** ya **invest** karte hain platform me — yahi se ROI generate hota hai.

### Donation flow:
1. Member donation form bharta hai (amount, method, currency)
2. Payment ya tho **direct UPI** se ya **crypto wallet** me USDT/BTC bhej ke
3. **Crypto deposit detection:** legacy me `getcallback-USDT-fund.asp` polling karta hai blockchain ko
4. Confirmation milti hai → `DONATIONDTL` me row add → ROI start

### Tables:
- `DONATIONDTL` (98 rows, ₹5.78L total) — main donation ledger
- `DONATIONDTL1` — backup / archive
- `DONATIONDTL_TASK` — task-based donations
- `INVESTMENT_REQ` — pending investment requests

### Series 1-8:
Different "investment plans" jisme:
- Series 1: ₹1,000 → returns till 1.5x
- Series 2: ₹5,000 → returns till 2x
- Series 3-8: increasing slabs with better rates

---

## 9. Withdrawal flow (most important admin task)

### Member side:
1. Member income wallet check karta hai
2. Withdrawal form bharta hai — amount, payment method (Bank / UPI / USDT / TRX)
3. Submit → `request_amount` table me row insert with `flag = 'N'` (pending)

### Admin side:
1. **Pending Withdrawals** screen pe sab pending dikhte hain
2. Each row me dikhega:
   - Member code, name, mobile
   - Requested amount
   - Bank details (account, IFSC, branch) — auto-joined from `bankdtl`
   - Date submitted
3. Admin verify karta hai → **Confirm** click
4. Admin enters:
   - **Paid amount** (after TDS)
   - **Transaction hash** (for crypto) or **UTR** (for bank)
   - **Remark**
5. System:
   - `request_amount.flag = 'Y'`
   - `request_amount.flag_date = NOW()`
   - `request_amount.amountx = paid_amount`
   - `request_amount.trans_hash = tx_hash`
   - Member ke income wallet se debit (`BRTRANSACTION_BINARY` me DR row)
6. Done — paisa member ko transfer kar dia
7. Admin can also **Reject** with reason → `flag = 'R'`

### TDS calculation:
- ₹10,000 se zyada withdrawal pe **5% TDS** auto-deduct
- `tdswithoutpan` member ke liye higher rate (~20%)
- TDS amount stored in `request_amount.TDS`

---

## 10. Admin operations — har screen kya karta hai

### Section 1: Admin Option (12 screens)

| Screen | Purpose | Backend table |
|---|---|---|
| Blocked ID List | Suspended members | `Entry WHERE FLAG='B'` |
| UnBlocked ID List | Active members | `Entry WHERE FLAG='U'` ya `'N'` |
| Member Registration Report | All members list | `Entry` |
| Member Registration Report [USERWISE] | Search by username/code | `Entry` with WHERE |
| Edit/View Profile | Member detail edit | UPDATE `Entry` |
| Edit/View Member Bank Details | Bank info | `bankdtl` |
| Change Admin User & Password | Admin auth | UPDATE `adminpwd` |
| Add News | Banner/notice | INSERT `news` |
| Add/Edit Products | Product catalog | `Product` |
| Add Product Delivery | Dispatch entry | INSERT `productdelivery` |
| Add Family Shopping Fund | FS-Fund credit | `donationdtl` ya `wallet_req` |
| Debit Family Shopping Fund | FS-Fund debit | `wallet_req` |

### Section 2: Wallet & Withdrawal (14 screens)

| Screen | Purpose |
|---|---|
| Monthwise Payout Report | Month-wise withdrawal totals |
| Pending / Confirm / Rejected Withdrawals | Status-filtered withdrawal list |
| Pin Issue | Bulk PIN generation form |
| Pin Issue Report | Generated PINs log |
| User Pin Box | Per-member PIN inventory |
| Pin Available | Unused PINs |
| Pin Delete From Pin Box | Revoke PIN |
| E-Pin Booking Form Report | Purchase requests |
| Accepted / Rejected E-Pin | Status filter |
| Product Delivery Report | Dispatch tracking |
| Family Shopping Fund Report | FS-Fund ledger |

### Section 3: Membership Feedback (9 screens)

| Screen | Purpose |
|---|---|
| Contact Report | Inbound contacts from public site |
| Complaint Resolve / Received | Customer complaints workflow |
| Royalty Income | Top-rank monthly payouts |
| Bonanza Income | Promotional bonuses |
| F.S Fund | Family Shopping Fund credits |
| Real Time Income | Live commission feed |
| F.S Real Time Income | Live FS-Fund movements |
| Investment Report (BY EPIN) | Donations by PIN |

### Section 4: Promotion Menu (7 screens)
- Static documents — Terms, Contract, Receipt, Invoice, Registration Form, PPT, Brochure
- Editable in the new admin panel (each saves to localStorage / can be moved to `Setting` table)

---

## 11. Tech stack

### Legacy (jo abhi production me hai)
- **Frontend + Backend:** Classic ASP / VBScript
- **Server-side rendering:** ASP pages directly query DB and emit HTML
- **Database:** Microsoft SQL Server 2014+
- **Hosting:** GoDaddy (Windows shared hosting)
- **Architecture:** Tightly coupled, no API layer

### New (migration target)
- **Frontend:** React 18 + Vite (single-page app)
- **Backend:** Node.js 18+ with Express 4 (REST JSON API)
- **Database:** MySQL 8 / MariaDB 10.11 (1:1 schema port from SQL Server)
- **Auth:** JWT + bcrypt (legacy plaintext auto-upgraded on first login)
- **Connection:** `mysql2/promise` with parameterised queries
- **Modules:** auth, dashboard, members, settings, kyc, fund-requests, withdrawals, bank, income (consolidated), pins, products, donations, wallets, raw (generic legacy report viewer)

### Why migrated?
- ASP is **end-of-life** (Microsoft last updated it 2002)
- SQL injection risk in legacy (string concatenation in queries)
- No API → mobile app banana mushkil
- React UI **faster + modern** + mobile-responsive
- JSON API → mobile app, partner integrations easy

---

## 12. Key database tables (106 total in dump)

### Members
- `Entry` (99 rows) — main member master, ~80 columns

### Income & Transactions
- `BRTRANSACTION_BINARY` (459 rows) — primary income ledger
- `BRTRANSACTION` — fund wallet ledger
- `BRTRANSACTION_WALLET` / `_REPURCHASE_WALLET` — work wallets
- `BRTRANSACTION_LEVEL`, `BRTRANSACTION_DIRECT`, `BRTRANSACTION_BONUS` — categorised
- `PAIRDTL` (888 rows) — binary pair matching log
- `AMTPAIRDTL`, `AMTPAIRDTL_LEVEL` — pair amount details

### Money in/out
- `DONATIONDTL` (98 rows) — investments / deposits
- `request_amount` (39 rows) — withdrawals
- `bankdtl` (98 rows) — member bank info
- `bankdtl_receipt` — bank deposit receipts

### PIN system
- `PINDATA` (112 rows) — issued PINs
- `PINDATA_REQ`, `PINMAST`, `PINTRANSFER`, `PINREQUEST_DATA`, `PINWALLET`

### Plan / Configuration
- `Setting` — global config (rates, capping, currencies)
- `LEVELMAST`, `LEVELMAST1`, `LEVELMAST2`, `LEVELMAST_*` — level income rates
- `Product` — product catalog
- `country_iso`, `cities`, `states` — geographic dropdowns

### Audit / Logs
- `ErrorLog` — application errors
- `closingdtl` — daily/period closings
- `usermails`, `usermaildtl`, `sendmails` — outbound emails
- `sms` — SMS log

### Achievers
- `RANK_ACHIVER`, `SERIES_ACHIVER`, `DIRECT_ACHIVER`

### Misc
- `news`, `popup`, `videotbl` — content
- `country_iso` — country list
- `enrollmentform` — enrollment form data

---

## 13. Schedulers / Background jobs (legacy)

Ye background tasks hai jo legacy me ASP scripts the (`Shedular/*.asp`) — daily / monthly run hote the via Windows Task Scheduler:

| Job | File | Frequency | Purpose |
|---|---|---|---|
| ROI / Growth | `Shedular/Growth.asp` → `SP_GROWTH` | Daily | Calculate daily ROI for active investments |
| Level Income | `Shedular/level.asp` → `SP_LEVEL` | Daily | Distribute level income to upline |
| Rewards | `Shedular/reward.asp` → `SP_REWARDS` | Monthly | Royalty / rank rewards |
| Series Turnover | `Shedular/turnover.asp` → `SP_TURNOVER` | Monthly | Series achievement payouts |
| Crypto Callback | `Shedular/getcallback-USDT-fund.asp` | Continuous polling | Detect blockchain deposits |
| Binary Close | (manual or scheduled) | Daily | Pair matching close, carry-forward |

> **Critical note:** Stored procedures (`SP_GROWTH`, `SP_LEVEL`, `SP_REWARDS`, `SP_TURNOVER`) **dump me available nahi the** — recovery query GoDaddy SQL Server pe run karna padega:
> ```sql
> SELECT name, OBJECT_DEFINITION(object_id) AS body FROM sys.procedures ORDER BY name;
> ```

---

## 14. Security notes (transparent disclosure)

### Legacy issues found in audit (1.5/10 grade)
1. **Plaintext passwords** in `adminpwd.pwd` — being upgraded to bcrypt on first login in new system
2. **SQL injection risk** in ASP query string concatenation — eliminated in new Node code (parameterised queries)
3. **Crypto callback unauthenticated** — `getcallback-USDT-fund.asp` polls a tenant-different URL with no signature verification. **Fund-theft vector.** Must be rewritten with HMAC + idempotency before going live.
4. **DB credentials hardcoded** in 3 ASP files with plaintext passwords
5. **No CSRF protection** in legacy forms (eliminated in new system via JSON API + JWT)
6. **No rate limiting** on login (added in new system via `express-rate-limit`)

### Compliance considerations (Indian regulation)

> **Important — read carefully.**
>
> Yeh platform **MLM + fixed ROI + binary plan** model use karta hai. Ye business model India me **multiple regulatory frameworks** ke neeche aata hai:
>
> - **RBI (Reserve Bank of India)** — koi bhi "deposit + return" scheme without RBI license illegal hoti hai
> - **SEBI** — agar "investment" ka product offer ho raha hai
> - **Direct Selling Guidelines 2021** (DPIIT) — MLM operations me compulsory compliance
> - **BUDS Act 2019** — "Banning of Unregulated Deposit Schemes" — fixed ROI promise illegal hai unless registered
>
> **Action items before production launch:**
> 1. Legal counsel se BUDS Act compliance review karwa lo
> 2. Direct Selling Association of India (DSA) me register karwao
> 3. Withdrawal pe 5% TDS deduct kar rahe ho — that's good, GST + 26AS reporting bhi sambhalo
> 4. Member-facing legal disclaimers add karo (Terms, Risk Disclosure)

---

## 15. Quick-reference admin flows

### Daily workflow
1. **Morning:**
   - Check **Pending Withdrawals** queue
   - Check **KYC pending** queue → approve / reject
2. **Throughout day:**
   - **PIN booking requests** approve karo as members request
   - **Crypto deposit alerts** monitor karo
3. **Evening:**
   - **Income closing** scheduler chala (if not auto)
   - **Daily report** dekho — Dashboard pe sab metrics
4. **Monthly:**
   - **Royalty / Rank achievers** verify
   - **Series turnover** scheduler run

### Member onboarding flow
1. Member registers with sponsor + placement
2. Pays via PIN ya direct deposit
3. Uploads KYC docs
4. Admin approves KYC
5. Admin assigns starting wallet balance / activates plan
6. Member sees income credits start

---

## 16. Migration status (as of 2026-05-07)

### ✅ Completed
- 106 tables 1:1 schema port (MySQL 8 / MariaDB)
- 18 tables seed data loaded
- Backend modules: auth, dashboard, members, settings, kyc, fund-requests, withdrawals, bank, income, pins, products, donations, wallets, generic raw-table viewer
- Frontend: 4-section admin sidebar mirroring legacy adminmenu.asp
- bcrypt password hashing with auto-upgrade
- JWT auth
- Audit logging (pino structured logs)
- Withdrawal transactions with `SELECT ... FOR UPDATE`

### ⏳ Pending (post-demo work)
- ROI scheduler (`SP_GROWTH` recovery + Node port)
- Level income scheduler (`SP_LEVEL`)
- Reward / Turnover schedulers
- Crypto deposit webhook redesign (HMAC + idempotency)
- Member-facing site migration (separate codebase)
- Per-admin role permissions
- File storage for KYC documents
- 2FA for admin (TOTP)

### 🔴 Blockers
- Stored procedures missing from .bak — need to query live SQL Server: `SELECT name, OBJECT_DEFINITION(object_id) FROM sys.procedures`
- 4 tables have `DECIMAL AUTO_INCREMENT` which MariaDB rejects — need column type fix

---

## 17. Demo cheat-sheet

For client / stakeholder demo, click karo in this order:

1. **Login** (top-right shows admin name)
2. **Dashboard** → "99 active members, ₹5,78,000 cumulative donations, ₹72,300 commission paid/pending"
3. **Members** → 99 members, search by username, click any → full profile
4. **Withdrawals → Pending** → 39 requests — show bank details auto-joined, click "Confirm" / "Reject"
5. **Income → Royalty Income** (filter by trans_type)
6. **Add News** → live insert demo (post → DB → table updates)
7. **Change Admin Password** → bcrypt update demo
8. **Promotion → Terms & Conditions** → Edit → Save (live editable docs)
9. **PINs** → 112 PINs, show issue/available/user-box tabs

---

## Appendix A: Connection details (current local setup)

```
MariaDB:    127.0.0.1:3308   user=root  password=(none)  db=reallife_db
Backend:    http://localhost:4000
Frontend:   http://localhost:5173
Login:      ReallifeEnterprises@24 / ReallifeEnterprises@2424
```

## Appendix B: File locations

```
Working dir:       C:\Users\Yoges\Downloads\@ReallifeEnterprises2424\
Legacy ASP:        @ReallifeEnterprises2424\@ReallifeEnterprises2424\  (224 .asp files)
Audit report:      ReallifeEnterprises2424_Audit_Report.docx
SQL Server .bak:   ReallifeEnterprises_DB_2026-05-07_00-05-41
Migration root:    migration\
  backend\         44 Node .js files
  frontend\        20+ React .jsx files
  db\              mysql_schema.sql (2136 lines), mysql_seed.sql (2833 lines)
  docs\            this file + ARCHITECTURE.md + WORKFLOW.md (1098 lines) + others
Local MariaDB:     C:\local-mysql\mariadb-10.11.10-winx64\
```

---

**Doc end.** Kuch bhi clarification chahiye to add karwa lo — sirf bata.
