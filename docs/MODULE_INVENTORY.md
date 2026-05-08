# Module Inventory

Every legacy `.asp` file mapped to a module, with migration status and
target endpoint. Status legend: ✅ done · 🔄 in progress · ⬜ pending ·
⚠️ duplicate (skip; confirm canonical) · 💀 dead code (delete after audit).

Generated 2026-05-07 from a manual scan of `@ReallifeEnterprises2424/`.
Update each row when you ship the corresponding new endpoint.

---

## 1. Authentication & Session ✅

| Legacy file       | New target                                   | Status |
| ----------------- | -------------------------------------------- | ------ |
| `index.asp`       | `POST /api/auth/login`                       | ✅     |
| `logout.asp`      | `POST /api/auth/logout`                      | ✅     |
| `adminpwd.asp`    | (admin password change — pending)            | ⬜     |
| `1.asp`           | (likely test / dead — confirm)               | 💀?    |

## 2. Dashboard ✅

| Legacy file        | New target                                  | Status |
| ------------------ | ------------------------------------------- | ------ |
| `adminmenu.asp`    | `GET /api/dashboard/overview`               | ✅     |
| `Admin.asp`        | (subset of adminmenu — likely redundant)    | ⚠️     |
| `Adminmyprofile.asp` | `GET /api/auth/me` (already covered)      | ✅     |

## 3. Member Management 🔄

| Legacy file                          | New target                                       | Status |
| ------------------------------------ | ------------------------------------------------ | ------ |
| `Adminmemberjoinrpt.asp`             | `GET /api/members?…`                             | ✅     |
| `Adminmemberjoinrpt-userwise.asp`    | `GET /api/members?spon_code=…`                   | ⬜     |
| `memberwiseregrpt.asp`               | `GET /api/members/registrations?…`               | ⬜     |
| `MemberNotInvstd.asp`                | `GET /api/members?never_invested=1`              | ⬜     |
| `EnrollFormRpt.asp`                  | `GET /api/members/enrollments`                   | ⬜     |
| `blockid.asp`, `blockidlist.asp`     | `POST /api/members/:id/block` + list            | ✅+⬜  |
| `Unblockidlist.asp`                  | (combined into block endpoint with `blocked:false`) | ✅  |
| `saveblock.asp`                      | (subsumed by /block endpoint)                    | ✅     |
| `adminedit_registration.asp`         | `PUT /api/members/:id`                           | ⬜     |
| `eredit_registration.asp`            | (duplicate of above — confirm canonical)         | ⚠️     |
| `admineditafterRegistration.asp`     | (post-edit redirect handler — folded into PUT)   | 💀     |
| `admineditsubmitform.asp`            | (form save handler — folded into PUT)            | 💀     |
| `address_rpt.asp`                    | `GET /api/members/:id/address`                   | ⬜     |
| `editcontactdtl.asp`, `contactdtl.asp` | `PUT /api/members/:id/contact`                | ⬜     |
| `contactdtlOLD.asp`                  | DELETE                                           | 💀     |

## 4. KYC ⬜

| Legacy file                | New target                                | Status |
| -------------------------- | ----------------------------------------- | ------ |
| `kyc_request.asp`          | `GET /api/kyc?status=pending`             | ⬜     |
| `photoaccept.asp`          | `POST /api/kyc/:id/photo/approve`         | ⬜     |
| `photoreject.asp`          | `POST /api/kyc/:id/photo/reject`          | ⬜     |
| `VerifyFlag.asp`           | `POST /api/members/:id/verify`            | ⬜     |
| `UpdateFlag.asp`           | (one-line flag toggle — fold into above)  | 💀     |
| `Upload_support_m.asp`     | `POST /api/kyc/:id/documents`             | ⬜     |

## 5. Bank / Wallet Details ⬜

| Legacy file              | New target                                 | Status |
| ------------------------ | ------------------------------------------ | ------ |
| `bankdtl.asp`            | `GET /api/members/:id/bank`                | ⬜     |
| `savebankdtl.asp`        | `PUT /api/members/:id/bank`                | ⬜     |
| `adminedit_bank.asp`     | (admin-side edit of same)                  | ⬜     |
| `admineditafterbank.asp` | (post-edit redirect — folded into PUT)     | 💀     |
| `DeleteBank.asp`, `DeleteBankDtl.asp` | `DELETE /api/members/:id/bank/:srno` | ⬜  |
| `bitcoindtl.asp`, `savebitcoindtl.asp` | `GET/PUT /api/members/:id/crypto-wallet` | ⬜ |
| `banksubmit.asp`         | `POST /api/members/:id/bank/receipt`       | ⬜     |
| `DeleteAcceptBankDtl.asp`| `DELETE /api/bank-receipts/:srno`          | ⬜     |

## 6. Fund Requests ⬜

| Legacy file                         | New target                                | Status |
| ----------------------------------- | ----------------------------------------- | ------ |
| `donationreq.asp`                   | `GET /api/fund-requests?type=donation`    | ⬜     |
| `donationreq1.asp`, `donationreq2.asp` | DELETE — confirm `donationreq.asp` is canonical | ⚠️ |
| `donatehelpadmin.asp`               | `POST /api/fund-requests/:id/approve`     | ⬜     |
| `donatehelpadmin1.asp`              | DELETE                                    | ⚠️     |
| `addfundrpt.asp`                    | `GET /api/fund-requests?type=add`         | ⬜     |
| `add-fund-upi-rpt.asp`              | `GET /api/fund-requests?type=upi`         | ⬜     |
| `Fundrequestrpt.asp`                | `GET /api/fund-requests`                  | ⬜     |
| `Fundrequestusdtrpt.asp`            | `GET /api/fund-requests?currency=USDT`    | ⬜     |
| `confirmfundrequestrpt.asp`         | `POST /api/fund-requests/:id/confirm`     | ⬜     |
| `confirmfundrequestrptNEW.asp`      | (newer variant — confirm canonical)       | ⚠️     |
| `confirmfundrequestusdtrpt.asp`     | `POST /api/fund-requests/:id/confirm` (currency in body) | ⬜ |
| `Rejectfundrequestrpt.asp`          | `POST /api/fund-requests/:id/reject`      | ⬜     |
| `Rejectfundrequestusdtrpt.asp`      | (folded into reject endpoint)             | ⬜     |
| `addfundwallet.asp`                 | `POST /api/fund-requests/manual-credit`   | ⬜     |
| `addfundwallet-income.asp`, `addfundwallet-income-BRBINARY.asp` | (income-wallet credits — separate endpoint) | ⬜ |
| `addfundworkwallet-income.asp`      | `POST /api/work-wallet/credit`            | ⬜     |
| `deductfundwallet.asp`, `deductfundwallet-income.asp`, `deductfundworkwallet-income.asp` | `POST /api/wallets/debit` | ⬜ |
| `minusfundrpt.asp`                  | `GET /api/wallets/debits`                 | ⬜     |
| `Upifund.asp`, `upigateway-rpt.asp`, `fastupirpt.asp` | UPI gateway report endpoints | ⬜  |
| `WEBUPIGATEWAY` (table-only)        | (no UI; populated by callbacks)           | n/a    |

## 7. Withdrawals / Payouts ⬜

| Legacy file                 | New target                                  | Status |
| --------------------------- | ------------------------------------------- | ------ |
| `walletrequest.asp`         | `POST /api/withdrawals` (member-side)       | ⬜     |
| `walletnext.asp`            | (multi-step flow — fold into above)         | ⬜     |
| `set-withdrawal.asp`        | `PUT /api/settings/withdrawal`              | ⬜     |
| `payoutadmin.asp`, `payoutadmin2.asp` | `GET /api/payouts/pending` + `POST /api/payouts/:id/process` | ⬜ |
| `payout2.asp`               | (variant — confirm canonical)               | ⚠️     |
| `monthwisepayout.asp`       | `GET /api/payouts/monthly?…`                | ⬜     |
| `ACCEPTrequest.asp`, `AcceptedRpt.asp` | `POST /api/payouts/:id/accept` + report | ⬜  |
| `RejectedRpt.asp`, `rejectrequest.asp` | `POST /api/payouts/:id/reject` + report | ⬜  |
| `saveaccept123.asp`, `savereject123.asp`, `savereject1234.asp`, `saveacceptusdt123.asp`, `saverejectusdt123.asp` | (form save handlers — fold into endpoints above) | 💀 |
| `set_director.asp`          | `PUT /api/settings/director`                | ⬜     |
| `setCharges.asp`            | `PUT /api/settings/charges`                 | ⬜     |
| `setProcessingChrg.asp`     | `PUT /api/settings/processing-charge`       | ⬜     |
| `setTranspotationChrgs.asp` | `PUT /api/settings/transport-charge`        | ⬜     |
| `setROI.asp`                | `PUT /api/settings/roi`                     | ⬜     |
| `setcoinrate.asp`           | `PUT /api/settings/coin-rate`               | ⬜     |

## 8. Binary Tree / Income ⬜

| Legacy file                                  | New target                                 | Status |
| -------------------------------------------- | ------------------------------------------ | ------ |
| `binaryrpt.asp`                              | `GET /api/binary/tree?root=…`              | ⬜     |
| `directBNrpt.asp`, `IndirectBNrpt.asp`       | `GET /api/income?type=direct/indirect&kind=bn` | ⬜  |
| `ExdirectBNrpt.asp`, `ExIndirectBNrpt.asp`   | `GET /api/income?type=extra-direct/extra-indirect&kind=bn` | ⬜ |
| `directincrpt.asp`, `Indirectincrpt.asp`     | `GET /api/income?type=direct/indirect`     | ⬜     |
| `Exdirectincrpt.asp`, `ExIndirectincrpt.asp` | `GET /api/income?type=extra-direct/extra-indirect` | ⬜  |
| `levelincrpt.asp`, `levelroiincrpt.asp`      | `GET /api/income?type=level`               | ⬜     |
| `passiveincrpt.asp`, `promtlevelincrpt.asp`  | `GET /api/income?type=passive/prompt-level` | ⬜    |
| `rewardincomerpt.asp`, `rewardinc-rpt-dtl.asp`, `RewardInc.asp` | `GET /api/income?type=reward` | ⬜ |
| `SpinnerInc.asp`                             | `GET /api/income?type=spinner`             | ⬜     |
| `roi.asp`, `roirpt.asp`, `roiclosing.asp`    | `GET /api/income?type=roi` + close action  | ⬜     |
| `matchingclosing.asp`                        | `POST /api/binary/close` (scheduler too)   | ⬜     |
| `TotalEarningrpt.asp`, `TotalEarningrpt-FS.asp`, `TotalEarningrpt_FS.asp` | `GET /api/income/summary` (with kind param) | ⬜ |
| `totinc-rpt-dtl.asp`                         | `GET /api/income/summary/detail`           | ⬜     |
| `summary-userwise.asp`                       | `GET /api/income/summary?member=…`         | ⬜     |
| `Binary_Income`, `BRTRANSACTION_BINARY` (tables) | (data backing the above queries)        | n/a    |

## 9. Series / Royalty / Achievers ⬜

| Legacy file                    | New target                                          | Status |
| ------------------------------ | --------------------------------------------------- | ------ |
| `Rankrpt.asp`                  | `GET /api/ranks`                                    | ⬜     |
| `royalty.asp`, `royalty-achiver.asp` | `GET /api/royalty?level=…`                    | ⬜     |
| `series-achiver.asp`           | `GET /api/series/achievers`                         | ⬜     |
| `series1-inc-rpt.asp` … `series8-inc-rpt.asp` | `GET /api/series/income?level=1..8` (single endpoint, parameter for series) | ⬜ |
| `series1-turnover.asp` … `series8-turnover.asp` | `GET /api/series/turnover?level=1..8` (single endpoint) | ⬜ |
| `Bonanza.asp`, `FRANCHISE.asp` | `GET /api/bonanza` / `/api/franchise`               | ⬜     |
| `elite_rpt.asp`                | `GET /api/elite-report`                             | ⬜     |

> **Refactor note:** the eight `series<N>-*` files differ only in the
> series number passed to the same SQL. Migrate them as **one** endpoint
> taking `?level=N`. This eliminates 16 files in one stroke (audit
> pointed this out as a P2 issue).

## 10. PIN / Pin Issuance ⬜

| Legacy file               | New target                          | Status |
| ------------------------- | ----------------------------------- | ------ |
| `Availablepin.asp`        | `GET /api/pins?status=available`    | ⬜     |
| `pin_issue_rept.asp`      | `GET /api/pins/issued`              | ⬜     |
| `pin_request_rpt.asp`     | `GET /api/pin-requests`             | ⬜     |
| `userpinbox.asp`          | `GET /api/members/:id/pins`         | ⬜     |
| `directpingenrate.asp`, `directpingenrate1.asp` | `POST /api/pins/generate` (for member) | ⬜ |
| `deletepin.asp`, `savedeletepin.asp` | `DELETE /api/pins/:srno`     | ⬜     |

## 11. Products / Delivery ⬜

| Legacy file                | New target                            | Status |
| -------------------------- | ------------------------------------- | ------ |
| `productmanagement.asp`    | `GET/POST /api/products`              | ⬜     |
| `AddProductDelivery.asp`   | `POST /api/product-delivery`          | ⬜     |
| `ProductDeliveryReport.asp`| `GET /api/product-delivery`           | ⬜     |
| `deliveryreport.asp`       | (variant — confirm canonical)         | ⚠️     |
| `purchaserpt.asp`          | `GET /api/purchases`                  | ⬜     |
| `coin-purchase-rpt.asp`    | `GET /api/coin-purchases`             | ⬜     |
| `topup-wallet-report-api.asp` | `GET /api/wallets/topups`          | ⬜     |

## 12. Investment / Commitment ⬜

| Legacy file                                | New target                                | Status |
| ------------------------------------------ | ----------------------------------------- | ------ |
| `investment_req.asp`                       | `GET/POST /api/investments/requests`      | ⬜     |
| `investment_profit_rpt.asp`                | `GET /api/investments/profits`            | ⬜     |
| `Investsave.asp`, `investnext.asp`         | (multi-step save — fold into POST)        | ⬜     |
| `cancelcommitmentform.asp`, `cancelcommitmentupdate.asp` | `POST /api/commitments/:id/cancel` | ⬜ |
| `commitment_repots_*.asp` (7 files: cash, profit, Doller, Doller_API, Doller_PIN, Doller_WALLET) | `GET /api/commitments/report?currency=…` | ⬜ |
| `getunconfirmcommitments.asp`              | `GET /api/commitments?status=pending`     | ⬜     |
| `reject_invest_req.asp`, `reject_wallet_req.asp` | `POST /api/investments/:id/reject` + `POST /api/wallet-requests/:id/reject` | ⬜ |

## 13. Family Shopping Fund / Donations ⬜

| Legacy file                       | New target                              | Status |
| --------------------------------- | --------------------------------------- | ------ |
| `addfamilyshoppingfund.asp`       | `POST /api/family-fund/credit`          | ⬜     |
| `debitfamilyshoppingfund.asp`     | `POST /api/family-fund/debit`           | ⬜     |
| `FamilyShoppingFundReport.asp`    | `GET /api/family-fund`                  | ⬜     |
| `Zozowallet.asp`                  | `GET /api/zozo-wallet`                  | ⬜     |
| `BeelingReceipt.asp`              | `GET /api/receipts/billing`             | ⬜     |
| `receipt.asp`, `reciept.asp`      | `GET /api/receipts/:id`                 | ⚠️     |

## 14. News / Popups / Mail / Video ⬜

| Legacy file                              | New target                            | Status |
| ---------------------------------------- | ------------------------------------- | ------ |
| `newslist.asp`, `editflashnews.asp`, `flashnews1.asp`, `updatenews.asp`, `NEWSADDED.asp` | `GET/POST/PUT /api/news` | ⬜ |
| `Addpopup.asp`, `Addpopup1.asp`          | `POST /api/popups`                    | ⬜     |
| `mailto.asp`, `sendmail.asp`, `sendmail1.asp`, `sentmailrpt.asp`, `sentmailrpt1.asp`, `mailsentmsg.asp`, `message.asp` | Notification module | ⬜ |
| `addvideo.asp`, `addvideo-inactive.asp`, `acceptvideo.asp`, `rejectvideo.asp` | `GET/POST /api/videos` + approval | ⬜ |

## 15. Surveys / Tasks ⬜

| Legacy file                                            | New target                          | Status |
| ------------------------------------------------------ | ----------------------------------- | ------ |
| `requestquesallsurvey.asp`, `requestquesallsurvey0.asp`, `requestquesallsurvey1.asp`, `requestquesallsurvey-auto-single.asp`, `requestquesallsurveypaid.asp` | `GET /api/surveys` (single endpoint, params for variants) | ⬜ |

> **Refactor note:** five files implementing the same listing with
> different filters. Migrate as one endpoint with query params.

## 16. Crypto / Scheduler (Stage 3) ⬜

| Legacy file                                          | New target                                   | Status |
| ---------------------------------------------------- | -------------------------------------------- | ------ |
| `Shedular/getcallback-USDT-fund.asp`, `getcallback-USDT-fund1.asp`, `getcallback-USDT-fund2.asp` | `POST /api/webhooks/usdt/fund` (HMAC verified) | ⬜ |
| `Shedular/getcallback-TRX-fund.asp`, `getcallback-TRX-fund-temp.asp`, `getcallback-TRX-fund-temp1.asp`, `getcallback-TRX.asp` | `POST /api/webhooks/trx/fund` (HMAC verified) | ⬜ |
| `Shedular/Growth.asp`                                | Cron job `jobs/growth.js`                    | ⬜     |
| `Shedular/level.asp`                                 | Cron job `jobs/level-income.js`              | ⬜     |
| `Shedular/reward.asp`                                | Cron job `jobs/reward.js`                    | ⬜     |
| `Shedular/TURNOVER.asp`                              | Cron job `jobs/turnover.js`                  | ⬜     |
| `Shedular/insertads.asp`                             | Cron job `jobs/insert-ads.js`                | ⬜     |
| `Shedular/removeaddress.asp`                         | Cron job `jobs/cleanup-address.js`           | ⬜     |
| `Shedular/trans_dtl.asp`                             | Cron job `jobs/transaction-detail.js`        | ⬜     |
| `Shedular/aspJSON1.17.asp`, `Shedular/confi.asp`     | (ASP helpers — not needed)                   | 💀     |
| `BTCAPI/` (PHP)                                      | Replace with Node BTC RPC client             | ⬜     |

## 17. Misc Helpers / API ⬜

| Legacy file               | New target                                    | Status |
| ------------------------- | --------------------------------------------- | ------ |
| `getbalance.asp`          | `GET /api/members/:id/balance`                | ⬜     |
| `getmember.asp`           | `GET /api/members/:id` (already covered)      | ✅     |
| `getunconfirmcommitments.asp` | (already in §12)                          | —      |
| `getusername.asp`         | `GET /api/members/lookup?username=…`          | ⬜     |
| `cash_wallet.asp`, `income_wallet.asp` | `GET /api/wallets/cash` / `/income`  | ⬜     |
| `Pay_Transfer` (table)    | `POST /api/transfers`                         | ⬜     |
| `pinwallet.asp` (search)  | `GET /api/wallets/pin`                        | ⬜     |
| `functionFile.asp`        | (helper functions — translated inline)        | 💀     |
| `header.asp`, `footer.asp`| AdminLayout                                   | ✅     |
| `connection.asp`          | `db/pool.js`                                  | ✅     |
| `tableToExcel.js`         | Use `xlsx` npm package per page if needed     | ⬜     |
| `gulpfile.js`             | (not needed; Vite handles bundling)           | 💀     |
| `Digiadspay.zip`          | DELETE — leftover backup in webroot           | 💀     |

## Summary

- Total `.asp` files: ~224
- Migrated so far: **13 modules** covering ~80 of the legacy files
  (auth, dashboard, members, settings, kyc, fund-requests, withdrawals,
  bank, wallets, income (consolidated 16+ report pages), donations, pins,
  products)
- Mapped to refactored endpoints (collapsing duplicates): **~130 unique endpoints**
- Identified as duplicate / dead: **~40 files**

### Status snapshot

| Section                  | Status      | Notes |
| ------------------------ | ----------- | ----- |
| 1. Auth                  | ✅ done     | login / logout / me |
| 2. Dashboard             | ✅ done     | overview + recent transactions |
| 3. Member management     | ✅ partial  | list/search/block/unblock; admin PUT pending |
| 4. KYC                   | ✅ done     | list pending + approve/reject by srno |
| 5. Bank details          | ✅ done     | per-member CRUD |
| 6. Fund requests         | ✅ done     | list (filter by status/method/date) + confirm/reject |
| 7. Withdrawals / payouts | ✅ done     | list + accept (with paid amount, hash, remark) + reject |
| 8. Income reports        | ✅ done     | one endpoint covering 16+ legacy files via `?type=…` |
| 9. Series / royalty      | ⬜ pending  | will reuse income module pattern |
| 10. PIN management       | ✅ done     | available/issued/requests + approve/reject |
| 11. Products / delivery  | ✅ partial  | products CRUD; delivery report pending |
| 12. Investment / commit  | ⬜ pending  |  |
| 13. Family fund / donations | ✅ partial | donations list/sum; family-fund credit/debit pending |
| 14. News / popups / mail | ⬜ pending  |  |
| 15. Surveys / tasks      | ⬜ pending  |  |
| 16. Crypto / Scheduler   | ⬜ pending  | requires HMAC + queue infra |
| 17. Misc helpers         | ✅ partial  | balance via /api/wallets/balance/:memberCode |

Migration capacity: a focused engineer can typically port 6–10 endpoints
per day after the first week (which is mostly understanding the binary-tree
math). The remaining back-office (sections 9, 12, 14, 15, plus the deeper
binary-tree math) should land in ~2 calendar weeks of focused
work, plus 1–2 weeks for the scheduler/crypto callbacks.
