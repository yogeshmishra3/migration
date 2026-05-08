"""Builds a polished Word version of PROJECT_OVERVIEW for client/stakeholder sharing.

Run: python build_overview_docx.py
Output: PROJECT_OVERVIEW.docx alongside this script.
"""

from docx import Document
from docx.shared import Pt, Inches, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement


# ---------- helpers ----------

def shade_cell(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), fill_hex)
    tcPr.append(shd)


def set_cell_borders(cell, color="BFBFBF", size="4"):
    tcPr = cell._tc.get_or_add_tcPr()
    tcBorders = OxmlElement('w:tcBorders')
    for edge in ("top", "left", "bottom", "right"):
        b = OxmlElement(f'w:{edge}')
        b.set(qn('w:val'), 'single')
        b.set(qn('w:sz'), size)
        b.set(qn('w:color'), color)
        tcBorders.append(b)
    tcPr.append(tcBorders)


def add_table(doc, headers, rows, header_fill="2E75B6", alt_fill="F2F2F2"):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.autofit = True
    table.style = 'Light Grid Accent 1'
    # header
    hdr = table.rows[0].cells
    for i, h in enumerate(headers):
        c = hdr[i]
        c.text = ""
        p = c.paragraphs[0]
        run = p.add_run(h)
        run.bold = True
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        run.font.size = Pt(10)
        shade_cell(c, header_fill)
        set_cell_borders(c)
        c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    # body
    for r_idx, row in enumerate(rows):
        for i, val in enumerate(row):
            c = table.rows[r_idx + 1].cells[i]
            c.text = ""
            p = c.paragraphs[0]
            run = p.add_run(str(val))
            run.font.size = Pt(10)
            if r_idx % 2 == 1:
                shade_cell(c, alt_fill)
            set_cell_borders(c)
            c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    return table


def add_paragraph(doc, text, bold=False, italic=False, size=11, after=6):
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    p.paragraph_format.space_after = Pt(after)
    return p


def add_h1(doc, text):
    p = doc.add_heading(text, level=1)
    for run in p.runs:
        run.font.color.rgb = RGBColor(0x1F, 0x38, 0x64)
    p.paragraph_format.space_before = Pt(18)
    p.paragraph_format.space_after = Pt(6)
    return p


def add_h2(doc, text):
    p = doc.add_heading(text, level=2)
    for run in p.runs:
        run.font.color.rgb = RGBColor(0x2E, 0x75, 0xB6)
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(4)
    return p


def add_h3(doc, text):
    p = doc.add_heading(text, level=3)
    for run in p.runs:
        run.font.color.rgb = RGBColor(0x44, 0x44, 0x44)
    return p


def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(style='List Bullet' if level == 0 else 'List Bullet 2')
    run = p.add_run(text)
    run.font.size = Pt(11)
    return p


def add_code_block(doc, code):
    p = doc.add_paragraph()
    run = p.add_run(code)
    run.font.name = 'Consolas'
    run.font.size = Pt(9)
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts')
        rPr.insert(0, rFonts)
    for attr in ('ascii', 'hAnsi', 'cs'):
        rFonts.set(qn(f'w:{attr}'), 'Consolas')
    pPr = p._element.get_or_add_pPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), 'F4F6FA')
    pPr.append(shd)
    return p


def add_callout(doc, text, fill="FFF4E3", border_color="B06A00"):
    """Light orange callout box."""
    table = doc.add_table(rows=1, cols=1)
    table.autofit = True
    cell = table.rows[0].cells[0]
    cell.text = ""
    p = cell.paragraphs[0]
    run = p.add_run(text)
    run.font.size = Pt(10)
    shade_cell(cell, fill)
    set_cell_borders(cell, color=border_color, size="6")
    return table


# ---------- document ----------

doc = Document()

# default font
style = doc.styles['Normal']
style.font.name = 'Calibri'
style.font.size = Pt(11)

# margins
for section in doc.sections:
    section.top_margin = Inches(0.8)
    section.bottom_margin = Inches(0.8)
    section.left_margin = Inches(0.9)
    section.right_margin = Inches(0.9)


# === COVER ===
title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title.add_run("Reallife Enterprises 2424")
run.bold = True
run.font.size = Pt(28)
run.font.color.rgb = RGBColor(0x1F, 0x38, 0x64)

subtitle = doc.add_paragraph()
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = subtitle.add_run("Complete Project Documentation")
run.font.size = Pt(16)
run.font.color.rgb = RGBColor(0x2E, 0x75, 0xB6)

doc.add_paragraph()
meta_p = doc.add_paragraph()
meta_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = meta_p.add_run("Prepared 2026-05-07 · For owner / business team / client briefings")
run.italic = True
run.font.size = Pt(10)
run.font.color.rgb = RGBColor(0x6B, 0x72, 0x80)

doc.add_paragraph()
doc.add_paragraph()


# === 1. Project kya hai ===
add_h1(doc, "1. Project kya hai (One-line)")
add_paragraph(
    doc,
    "Reallife Enterprises 2424 ek MLM (Multi-Level Marketing) + crypto-earning platform hai jisme members "
    "binary tree me join hote hain, ROI / level income / bonus kamaate hain multi-currency wallets me "
    "(INR / UPI / BTC / USDT / TRX), aur withdrawal request submit karke admin se paisa nikalwa sakte hain."
)
add_paragraph(doc, "Project me do alag systems hain:", bold=True)
add_table(doc,
    headers=["Side", "URL pattern (legacy)", "Kaam"],
    rows=[
        ["Member-side", "/login.asp, /dashboard.asp etc.", "Member khud register / login / income dekhe / fund deposit / withdrawal request"],
        ["Admin-side", "/admin/*.asp (224 files)", "Admin members manage kare, KYC approve, withdrawals process, PIN issue, settings change"],
    ])
add_callout(doc, "Jo migration ho rahi hai vo admin-side hai. Member-side abhi pending hai (separate codebase).")


# === 2. Business model ===
add_h1(doc, "2. Business model — paisa kahan se aur kahan jaata hai")

add_h2(doc, "Money flow (input)")
add_bullet(doc, "New member joins with a Sponsor (referrer) and Placement (binary position L/R)")
add_bullet(doc, "Member buys an e-PIN worth ₹X (or pays directly) — yeh enrollment maani jaati hai")
add_bullet(doc, "Ya phir member donation karta hai (USDT / BTC / INR) — Donation tables me record hota hai")
add_bullet(doc, "Member ka paisa company ke account / wallet me jaata hai")

add_h2(doc, "Money flow (output — income generation)")
add_paragraph(doc, "Member ko niche ke types ka income milta hai automatically (scheduler chalta hai daily):")
add_table(doc,
    headers=["Income Type", "Kaise milta hai"],
    rows=[
        ["Direct Income", "Apne sponsor ko commission"],
        ["Indirect Income", "Sponsor ke sponsor ko (level 2+)"],
        ["Extra Direct / Indirect", "Bonus rates"],
        ["Direct Bonus / Indirect Bonus", "Volume-based bonus"],
        ["Level Income", "5–15 levels deep, har level pe small %"],
        ["Pair Income (Binary)", "L:R pair match ho to fixed amount"],
        ["ROI / Growth Income", "Daily fixed % on investment (Ponzi-style)"],
        ["Royalty Income", "Top achievers ko monthly cut"],
        ["Bonanza Income", "Special promotional bonuses"],
        ["Series Achievers (1–8)", "Series goals achieve karne pe lump sum"],
        ["Reward / Rank Income", "Rank achieve karne pe one-time reward"],
        ["Real Time Income", "Live commission jab koi neeche join kare"],
    ])
add_callout(doc, "Total 24 different income types hain (legacy BRTRANSACTION_BINARY.trans_type me).")

add_h2(doc, "Money flow (withdrawal)")
add_bullet(doc, "Member apni 'income wallet' se withdrawal request banata hai (request_amount table)")
add_bullet(doc, "Admin dashboard pe pending request dikhta hai")
add_bullet(doc, "Admin Confirm karta hai → bank transfer / crypto transfer hota hai → flag = 'Y' (paid)")
add_bullet(doc, "Ya admin Reject kar sakta hai → flag = 'R'")


# === 3. Member journey ===
add_h1(doc, "3. Member ka pura journey")
journey_steps = [
    "Sponsor link / referral se aana",
    "Registration form bharna (Sponsor Code, Placement, Personal info, Bank details)",
    "Payment / e-PIN se enrollment activate karna",
    "KYC documents upload karna (PAN, Aadhaar, Bank proof)",
    "Admin KYC approve karega",
    "Binary tree me placement ho jaayega (L / R)",
    "Daily income generate hone lagega (scheduler chalega)",
    "Income wallet me amount accumulate hoga",
    "Member withdrawal request submit kar sakta hai (min ₹500 ya configured limit)",
    "Admin verify + transfer",
    "Pair income / level income chalu rahega jab tak member active hai",
]
for i, step in enumerate(journey_steps, 1):
    p = doc.add_paragraph(style='List Number')
    run = p.add_run(step)
    run.font.size = Pt(11)


# === 4. Income Types ===
add_h1(doc, "4. Income Types — har ek detail me")

income_blocks = [
    ("4.1 Direct Income", [
        ("Trigger", "Aapke direct sponsored member kuch buy kare ya enroll kare"),
        ("Calculation", "enrolment_amount × DIRECT_RATE% (Setting table me rate hai)"),
        ("Frequency", "Real-time (immediately on enrollment)"),
        ("Where stored", "BRTRANSACTION_BINARY with trans_type = 'DIRECT'"),
    ]),
    ("4.2 Indirect Income", [
        ("Trigger", "Aapke sponsor ke sponsor (i.e. aap level-2 sponsor ho), and so on"),
        ("Levels", "Usually 5–15 deep depending on plan"),
        ("Storage", "trans_type = 'INDIRECT' ya 'BRTRANSACTION_LEVEL'"),
    ]),
    ("4.3 Pair / Binary Matching Income", [
        ("Trigger", "Daily binary close ke time (SP_GROWTH / SP_LEVEL stored procs)"),
        ("Logic", "L-leg aur R-leg ka business compare hota hai. Min(L, R) × MATCHING_RATE = pair income."),
        ("Carry forward", "Higher leg ka extra business next day ke liye saved hota hai."),
        ("Storage", "PAIRDTL (888 rows in dump) + AMTPAIRDTL"),
    ]),
    ("4.4 ROI / Growth Income", [
        ("Trigger", "Daily ya monthly scheduled job"),
        ("Logic", "Active investment × DAILY_PERCENT% — har din member ke wallet me credit"),
        ("Capping", "Usually 1.5x to 3x of original investment (after that ROI band ho jaata hai)"),
        ("Stored proc", "SP_GROWTH (jo abhi missing hai legacy backup me)"),
    ]),
    ("4.5 Level Income", [
        ("Trigger", "Daily / weekly / monthly close"),
        ("Levels", "Configured in LEVELMAST, LEVELMAST1, LEVELMAST2, LEVELMAST_PASSIVE, LEVELMAST_REWARD, LEVELMAST_SERIES, LEVELMAST_AD"),
        ("Per-level rates", "Different % for level 1, 2, 3, ... 15 each"),
        ("Stored proc", "SP_LEVEL (missing in dump)"),
    ]),
    ("4.6 Royalty / Series / Rank Income", [
        ("Eligibility", "Member ke neeche specific number of pairs / business turnover"),
        ("Triggers", "Scheduled job (SP_REWARDS, SP_TURNOVER)"),
        ("Tables", "RANK_ACHIVER, SERIES_ACHIVER, DIRECT_ACHIVER"),
    ]),
]
for heading, kv in income_blocks:
    add_h2(doc, heading)
    for k, v in kv:
        p = doc.add_paragraph()
        r = p.add_run(f"{k}: ")
        r.bold = True
        r.font.size = Pt(11)
        r2 = p.add_run(v)
        r2.font.size = Pt(11)


# === 5. Wallets ===
add_h1(doc, "5. Wallet system")
add_paragraph(doc, "Member ke 3 wallets hote hain:")
add_table(doc,
    headers=["Wallet", "Kya hai", "Fund kahan se", "Use kahan"],
    rows=[
        ["Fund Wallet", "Member ne deposit kiya hua paisa", "Direct deposit / crypto callback", "New enrollments / re-investment"],
        ["Income Wallet", "Income credits", "All 24 income types se", "Withdrawal requests"],
        ["Work / Re-purchase Wallet", "Re-purchase / shopping ke liye", "Capping ka excess + bonus", "Product purchase"],
    ])

add_h3(doc, "Tables")
add_bullet(doc, "BRTRANSACTION — Fund wallet ledger")
add_bullet(doc, "BRTRANSACTION_BINARY — Income wallet ledger")
add_bullet(doc, "BRTRANSACTION_WALLET / _REPURCHASE_WALLET — Work wallet")
add_bullet(doc, "Each row me DR (debit), CR (credit), TRANS_TYPE, MEMB_CODE, TDATE")

add_h3(doc, "Balance calculation")
add_code_block(doc, "SELECT SUM(CR) - SUM(DR) AS balance\nFROM BRTRANSACTION_BINARY\nWHERE MEMB_CODE = ? AND flag = 'Y'")


# === 6. PIN system ===
add_h1(doc, "6. PIN system (e-PIN)")
add_paragraph(doc, "E-PINs ek alphanumeric coupon hai jo new member ka enrollment activate karta hai.")

add_h2(doc, "Flow")
pin_flow = [
    "Admin PIN issue karta hai (PINDATA table) — generated random codes",
    "Existing member PIN purchase request banata hai (PINDATA_REQ table) — payment proof attach karke",
    "Admin PIN request approve karta hai → PIN issued to member's PIN box",
    "Member uss PIN ko share karta hai with new joinee (or himself uses for self-enrollment)",
    "New joinee PIN enter karta hai during registration",
    "PIN consumed ho jaata hai → enrollment activated",
]
for step in pin_flow:
    p = doc.add_paragraph(style='List Number')
    run = p.add_run(step)
    run.font.size = Pt(11)

add_h2(doc, "Admin screens")
for s in ["Pin Issue — bulk generation",
          "Pin Issue Report — kab kab PINs issue hue",
          "Pin Available — kitne unused",
          "User Pin Box — kis member ke pass kitne PINs hain",
          "E-Pin Booking Form Report — purchase requests",
          "Accepted / Rejected E-Pin Booking — status-wise filter",
          "Pin Delete From Pin Box — admin can revoke"]:
    add_bullet(doc, s)

add_h2(doc, "Tables")
for t in ["PINDATA (112 rows) — issued PINs",
          "PINDATA_REQ — purchase requests",
          "PINMAST — PIN master / templates",
          "PINTRANSFER — PIN transfers between members",
          "DELETEPINBOX — audit log of revoked PINs",
          "PINREQUEST_DATA — request details"]:
    add_bullet(doc, t)


# === 7. KYC ===
add_h1(doc, "7. KYC flow")
add_paragraph(doc, "Compliance ke liye each member ko KYC submit karna padta hai before withdrawal.")

add_h2(doc, "Steps")
kyc_steps = [
    "Member uploads PAN card image, Aadhaar card image, Bank passbook / cheque image",
    "Admin opens KYC pending list (/api/kyc?status=pending)",
    "Admin reviews documents → Approve or Reject",
    "On approve: Entry.verify_flag = 'Y', Entry.M_Status = 'Y'",
    "Withdrawal eligibility unlock ho jaati hai",
]
for step in kyc_steps:
    p = doc.add_paragraph(style='List Number')
    run = p.add_run(step)
    run.font.size = Pt(11)

add_h2(doc, "Tables & flags")
add_bullet(doc, "kyc — KYC records, document paths, status")
add_bullet(doc, "Entry.verify_flag, Entry.M_Status, Entry.KYCSTATUS")

add_h2(doc, "KYC types")
add_bullet(doc, "Personal KYC (PAN / Aadhaar)")
add_bullet(doc, "Bank KYC (account verification via small test deposit)")


# === 8. Donations ===
add_h1(doc, "8. Donations / Investments")
add_paragraph(doc, "Members donate ya invest karte hain platform me — yahi se ROI generate hota hai.")

add_h2(doc, "Donation flow")
for step in [
    "Member donation form bharta hai (amount, method, currency)",
    "Payment ya tho direct UPI se ya crypto wallet me USDT / BTC bhej ke",
    "Crypto deposit detection: legacy me getcallback-USDT-fund.asp polling karta hai blockchain ko",
    "Confirmation milti hai → DONATIONDTL me row add → ROI start",
]:
    p = doc.add_paragraph(style='List Number')
    p.add_run(step).font.size = Pt(11)

add_h2(doc, "Tables")
add_bullet(doc, "DONATIONDTL (98 rows, ₹5.78L total) — main donation ledger")
add_bullet(doc, "DONATIONDTL1 — backup / archive")
add_bullet(doc, "DONATIONDTL_TASK — task-based donations")
add_bullet(doc, "INVESTMENT_REQ — pending investment requests")

add_h2(doc, "Series 1–8")
add_paragraph(doc, "Different 'investment plans' jisme:")
add_bullet(doc, "Series 1: ₹1,000 → returns till 1.5x")
add_bullet(doc, "Series 2: ₹5,000 → returns till 2x")
add_bullet(doc, "Series 3–8: increasing slabs with better rates")


# === 9. Withdrawal flow ===
add_h1(doc, "9. Withdrawal flow (most important admin task)")

add_h2(doc, "Member side")
for step in [
    "Member income wallet check karta hai",
    "Withdrawal form bharta hai — amount, payment method (Bank / UPI / USDT / TRX)",
    "Submit → request_amount table me row insert with flag = 'N' (pending)",
]:
    p = doc.add_paragraph(style='List Number')
    p.add_run(step).font.size = Pt(11)

add_h2(doc, "Admin side")
admin_steps = [
    "Pending Withdrawals screen pe sab pending dikhte hain",
    "Each row me dikhega: Member code, name, mobile, requested amount, bank details (auto-joined from bankdtl), date submitted",
    "Admin verify karta hai → Confirm click",
    "Admin enters: Paid amount (after TDS), Transaction hash (for crypto) or UTR (for bank), Remark",
    "System updates request_amount.flag='Y', flag_date=NOW(), amountx=paid_amount, trans_hash=tx_hash, and debits member's income wallet (BRTRANSACTION_BINARY DR row)",
    "Done — paisa member ko transfer kar dia",
    "Admin can also Reject with reason → flag = 'R'",
]
for s in admin_steps:
    p = doc.add_paragraph(style='List Number')
    p.add_run(s).font.size = Pt(11)

add_h2(doc, "TDS calculation")
add_bullet(doc, "₹10,000 se zyada withdrawal pe 5% TDS auto-deduct")
add_bullet(doc, "tdswithoutpan member ke liye higher rate (~20%)")
add_bullet(doc, "TDS amount stored in request_amount.TDS")


# === 10. Admin operations ===
add_h1(doc, "10. Admin operations — har screen ka kaam")

add_h2(doc, "Section 1: Admin Option (12 screens)")
add_table(doc,
    headers=["Screen", "Purpose", "Backend table"],
    rows=[
        ["Blocked ID List", "Suspended members", "Entry WHERE FLAG='B'"],
        ["UnBlocked ID List", "Active members", "Entry WHERE FLAG='U' or 'N'"],
        ["Member Registration Report", "All members list", "Entry"],
        ["Member Registration Report [USERWISE]", "Search by username/code", "Entry with WHERE"],
        ["Edit / View Profile", "Member detail edit", "UPDATE Entry"],
        ["Edit / View Member Bank Details", "Bank info", "bankdtl"],
        ["Change Admin User & Password", "Admin auth", "UPDATE adminpwd"],
        ["Add News", "Banner / notice", "INSERT news"],
        ["Add / Edit Products", "Product catalog", "Product"],
        ["Add Product Delivery", "Dispatch entry", "INSERT productdelivery"],
        ["Add Family Shopping Fund", "FS-Fund credit", "donationdtl / wallet_req"],
        ["Debit Family Shopping Fund", "FS-Fund debit", "wallet_req"],
    ])

add_h2(doc, "Section 2: Wallet & Withdrawal (14 screens)")
add_table(doc,
    headers=["Screen", "Purpose"],
    rows=[
        ["Monthwise Payout Report", "Month-wise withdrawal totals"],
        ["Pending / Confirm / Rejected Withdrawals", "Status-filtered withdrawal list"],
        ["Pin Issue", "Bulk PIN generation form"],
        ["Pin Issue Report", "Generated PINs log"],
        ["User Pin Box", "Per-member PIN inventory"],
        ["Pin Available", "Unused PINs"],
        ["Pin Delete From Pin Box", "Revoke PIN"],
        ["E-Pin Booking Form Report", "Purchase requests"],
        ["Accepted / Rejected E-Pin", "Status filter"],
        ["Product Delivery Report", "Dispatch tracking"],
        ["Family Shopping Fund Report", "FS-Fund ledger"],
    ])

add_h2(doc, "Section 3: Membership Feedback (9 screens)")
add_table(doc,
    headers=["Screen", "Purpose"],
    rows=[
        ["Contact Report", "Inbound contacts from public site"],
        ["Complaint Resolve / Received", "Customer complaints workflow"],
        ["Royalty Income", "Top-rank monthly payouts"],
        ["Bonanza Income", "Promotional bonuses"],
        ["F.S Fund", "Family Shopping Fund credits"],
        ["Real Time Income", "Live commission feed"],
        ["F.S Real Time Income", "Live FS-Fund movements"],
        ["Investment Report (BY EPIN)", "Donations by PIN"],
    ])

add_h2(doc, "Section 4: Promotion Menu (7 screens)")
add_paragraph(doc,
    "Static documents — Terms, Contract, Receipt, Invoice, Registration Form, PPT, Brochure. "
    "Editable in the new admin panel (each saves to localStorage / can be moved to Setting table).")


# === 11. Tech stack ===
add_h1(doc, "11. Tech stack")

add_h2(doc, "Legacy (jo abhi production me hai)")
for t in [
    "Frontend + Backend: Classic ASP / VBScript",
    "Server-side rendering: ASP pages directly query DB and emit HTML",
    "Database: Microsoft SQL Server 2014+",
    "Hosting: GoDaddy (Windows shared hosting)",
    "Architecture: Tightly coupled, no API layer",
]: add_bullet(doc, t)

add_h2(doc, "New (migration target)")
for t in [
    "Frontend: React 18 + Vite (single-page app)",
    "Backend: Node.js 18+ with Express 4 (REST JSON API)",
    "Database: MySQL 8 / MariaDB 10.11 (1:1 schema port from SQL Server)",
    "Auth: JWT + bcrypt (legacy plaintext auto-upgraded on first login)",
    "Connection: mysql2/promise with parameterised queries",
    "Modules: auth, dashboard, members, settings, kyc, fund-requests, withdrawals, bank, income (consolidated), pins, products, donations, wallets, raw (generic legacy report viewer)",
]: add_bullet(doc, t)

add_h2(doc, "Why migrated?")
for t in [
    "ASP is end-of-life (Microsoft last updated it 2002)",
    "SQL injection risk in legacy (string concatenation in queries)",
    "No API → mobile app banana mushkil",
    "React UI faster + modern + mobile-responsive",
    "JSON API → mobile app, partner integrations easy",
]: add_bullet(doc, t)


# === 12. Tables ===
add_h1(doc, "12. Key database tables (106 total in dump)")

add_h2(doc, "Members")
add_bullet(doc, "Entry (99 rows) — main member master, ~80 columns")

add_h2(doc, "Income & Transactions")
for t in ["BRTRANSACTION_BINARY (459 rows) — primary income ledger",
          "BRTRANSACTION — fund wallet ledger",
          "BRTRANSACTION_WALLET / _REPURCHASE_WALLET — work wallets",
          "BRTRANSACTION_LEVEL, BRTRANSACTION_DIRECT, BRTRANSACTION_BONUS — categorised",
          "PAIRDTL (888 rows) — binary pair matching log",
          "AMTPAIRDTL, AMTPAIRDTL_LEVEL — pair amount details"]:
    add_bullet(doc, t)

add_h2(doc, "Money in/out")
for t in ["DONATIONDTL (98 rows) — investments / deposits",
          "request_amount (39 rows) — withdrawals",
          "bankdtl (98 rows) — member bank info",
          "bankdtl_receipt — bank deposit receipts"]:
    add_bullet(doc, t)

add_h2(doc, "PIN system")
add_bullet(doc, "PINDATA (112 rows) — issued PINs")
add_bullet(doc, "PINDATA_REQ, PINMAST, PINTRANSFER, PINREQUEST_DATA, PINWALLET")

add_h2(doc, "Plan / Configuration")
for t in ["Setting — global config (rates, capping, currencies)",
          "LEVELMAST, LEVELMAST1, LEVELMAST2, LEVELMAST_* — level income rates",
          "Product — product catalog",
          "country_iso, cities, states — geographic dropdowns"]:
    add_bullet(doc, t)

add_h2(doc, "Audit / Logs")
for t in ["ErrorLog — application errors",
          "closingdtl — daily / period closings",
          "usermails, usermaildtl, sendmails — outbound emails",
          "sms — SMS log"]:
    add_bullet(doc, t)

add_h2(doc, "Achievers")
add_bullet(doc, "RANK_ACHIVER, SERIES_ACHIVER, DIRECT_ACHIVER")

add_h2(doc, "Misc")
for t in ["news, popup, videotbl — content",
          "country_iso — country list",
          "enrollmentform — enrollment form data"]:
    add_bullet(doc, t)


# === 13. Schedulers ===
add_h1(doc, "13. Schedulers / Background jobs (legacy)")
add_paragraph(doc,
    "Yeh background tasks hai jo legacy me ASP scripts the (Shedular/*.asp) — daily / monthly run hote the via Windows Task Scheduler:")
add_table(doc,
    headers=["Job", "File", "Frequency", "Purpose"],
    rows=[
        ["ROI / Growth", "Shedular/Growth.asp → SP_GROWTH", "Daily", "Calculate daily ROI for active investments"],
        ["Level Income", "Shedular/level.asp → SP_LEVEL", "Daily", "Distribute level income to upline"],
        ["Rewards", "Shedular/reward.asp → SP_REWARDS", "Monthly", "Royalty / rank rewards"],
        ["Series Turnover", "Shedular/turnover.asp → SP_TURNOVER", "Monthly", "Series achievement payouts"],
        ["Crypto Callback", "Shedular/getcallback-USDT-fund.asp", "Continuous polling", "Detect blockchain deposits"],
        ["Binary Close", "(manual or scheduled)", "Daily", "Pair matching close, carry-forward"],
    ])
add_callout(doc,
    "Critical note: Stored procedures (SP_GROWTH, SP_LEVEL, SP_REWARDS, SP_TURNOVER) dump me available nahi the. "
    "Recovery query GoDaddy SQL Server pe run karna padega: "
    "SELECT name, OBJECT_DEFINITION(object_id) AS body FROM sys.procedures ORDER BY name;",
    fill="FDE7E7", border_color="C00000")


# === 14. Security ===
add_h1(doc, "14. Security notes (transparent disclosure)")

add_h2(doc, "Legacy issues found in audit (1.5/10 grade)")
issues = [
    "Plaintext passwords in adminpwd.pwd — being upgraded to bcrypt on first login in new system",
    "SQL injection risk in ASP query string concatenation — eliminated in new Node code (parameterised queries)",
    "Crypto callback unauthenticated — getcallback-USDT-fund.asp polls a tenant-different URL with no signature verification. Fund-theft vector. Must be rewritten with HMAC + idempotency before going live.",
    "DB credentials hardcoded in 3 ASP files with plaintext passwords",
    "No CSRF protection in legacy forms (eliminated in new system via JSON API + JWT)",
    "No rate limiting on login (added in new system via express-rate-limit)",
]
for i, issue in enumerate(issues, 1):
    p = doc.add_paragraph(style='List Number')
    p.add_run(issue).font.size = Pt(11)

add_h2(doc, "Compliance considerations (Indian regulation)")
add_callout(doc,
    "Important — read carefully.\n\n"
    "Yeh platform MLM + fixed ROI + binary plan model use karta hai. Ye business model India me multiple regulatory frameworks ke neeche aata hai:\n\n"
    "• RBI (Reserve Bank of India) — koi bhi 'deposit + return' scheme without RBI license illegal hoti hai\n"
    "• SEBI — agar 'investment' ka product offer ho raha hai\n"
    "• Direct Selling Guidelines 2021 (DPIIT) — MLM operations me compulsory compliance\n"
    "• BUDS Act 2019 — 'Banning of Unregulated Deposit Schemes' — fixed ROI promise illegal hai unless registered\n\n"
    "Action items before production launch:\n"
    "1. Legal counsel se BUDS Act compliance review karwa lo\n"
    "2. Direct Selling Association of India (DSA) me register karwao\n"
    "3. Withdrawal pe 5% TDS deduct kar rahe ho — that's good, GST + 26AS reporting bhi sambhalo\n"
    "4. Member-facing legal disclaimers add karo (Terms, Risk Disclosure)",
    fill="FDE7E7", border_color="C00000")


# === 15. Quick-ref ===
add_h1(doc, "15. Quick-reference admin flows")

add_h2(doc, "Daily workflow")
add_paragraph(doc, "Morning:", bold=True)
add_bullet(doc, "Check Pending Withdrawals queue")
add_bullet(doc, "Check KYC pending queue → approve / reject")
add_paragraph(doc, "Throughout day:", bold=True)
add_bullet(doc, "PIN booking requests approve karo as members request")
add_bullet(doc, "Crypto deposit alerts monitor karo")
add_paragraph(doc, "Evening:", bold=True)
add_bullet(doc, "Income closing scheduler chala (if not auto)")
add_bullet(doc, "Daily report dekho — Dashboard pe sab metrics")
add_paragraph(doc, "Monthly:", bold=True)
add_bullet(doc, "Royalty / Rank achievers verify")
add_bullet(doc, "Series turnover scheduler run")

add_h2(doc, "Member onboarding flow")
for s in [
    "Member registers with sponsor + placement",
    "Pays via PIN ya direct deposit",
    "Uploads KYC docs",
    "Admin approves KYC",
    "Admin assigns starting wallet balance / activates plan",
    "Member sees income credits start",
]:
    p = doc.add_paragraph(style='List Number')
    p.add_run(s).font.size = Pt(11)


# === 16. Migration status ===
add_h1(doc, "16. Migration status (as of 2026-05-07)")

add_h2(doc, "Completed")
for t in [
    "106 tables 1:1 schema port (MySQL 8 / MariaDB)",
    "18 tables seed data loaded",
    "Backend modules: auth, dashboard, members, settings, kyc, fund-requests, withdrawals, bank, income, pins, products, donations, wallets, generic raw-table viewer",
    "Frontend: 4-section admin sidebar mirroring legacy adminmenu.asp",
    "bcrypt password hashing with auto-upgrade",
    "JWT auth",
    "Audit logging (pino structured logs)",
    "Withdrawal transactions with SELECT ... FOR UPDATE",
]:
    add_bullet(doc, t)

add_h2(doc, "Pending (post-demo work)")
for t in [
    "ROI scheduler (SP_GROWTH recovery + Node port)",
    "Level income scheduler (SP_LEVEL)",
    "Reward / Turnover schedulers",
    "Crypto deposit webhook redesign (HMAC + idempotency)",
    "Member-facing site migration (separate codebase)",
    "Per-admin role permissions",
    "File storage for KYC documents",
    "2FA for admin (TOTP)",
]:
    add_bullet(doc, t)

add_h2(doc, "Blockers")
for t in [
    "Stored procedures missing from .bak — need to query live SQL Server: SELECT name, OBJECT_DEFINITION(object_id) FROM sys.procedures",
    "4 tables have DECIMAL AUTO_INCREMENT which MariaDB rejects — need column type fix",
]:
    add_bullet(doc, t)


# === 17. Demo cheat-sheet ===
add_h1(doc, "17. Demo cheat-sheet")
add_paragraph(doc, "For client / stakeholder demo, click karo in this order:")
demo_steps = [
    "Login (top-right shows admin name)",
    'Dashboard → "99 active members, ₹5,78,000 cumulative donations, ₹72,300 commission paid/pending"',
    "Members → 99 members, search by username, click any → full profile",
    'Withdrawals → Pending → 39 requests — show bank details auto-joined, click "Confirm" / "Reject"',
    "Income → Royalty Income (filter by trans_type)",
    "Add News → live insert demo (post → DB → table updates)",
    "Change Admin Password → bcrypt update demo",
    "Promotion → Terms & Conditions → Edit → Save (live editable docs)",
    "PINs → 112 PINs, show issue / available / user-box tabs",
]
for s in demo_steps:
    p = doc.add_paragraph(style='List Number')
    p.add_run(s).font.size = Pt(11)


# === Appendix A ===
doc.add_page_break()
add_h1(doc, "Appendix A: Connection details (current local setup)")
add_code_block(doc,
    "MariaDB:    127.0.0.1:3308   user=root  password=(none)  db=reallife_db\n"
    "Backend:    http://localhost:4000\n"
    "Frontend:   http://localhost:5173\n"
    "Login:      ReallifeEnterprises@24 / ReallifeEnterprises@2424"
)


# === Appendix B ===
add_h1(doc, "Appendix B: File locations")
add_code_block(doc,
    "Working dir:       C:\\Users\\Yoges\\Downloads\\@ReallifeEnterprises2424\\\n"
    "Legacy ASP:        @ReallifeEnterprises2424\\@ReallifeEnterprises2424\\  (224 .asp files)\n"
    "Audit report:      ReallifeEnterprises2424_Audit_Report.docx\n"
    "SQL Server .bak:   ReallifeEnterprises_DB_2026-05-07_00-05-41\n"
    "Migration root:    migration\\\n"
    "  backend\\         44 Node .js files\n"
    "  frontend\\        20+ React .jsx files\n"
    "  db\\              mysql_schema.sql (2136 lines), mysql_seed.sql (2833 lines)\n"
    "  docs\\            this file + ARCHITECTURE.md + WORKFLOW.md (1098 lines) + others\n"
    "Local MariaDB:     C:\\local-mysql\\mariadb-10.11.10-winx64\\"
)


# Save
import os
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "PROJECT_OVERVIEW.docx")
doc.save(out)
print(f"Saved: {out}")
print(f"Size: {os.path.getsize(out):,} bytes")
