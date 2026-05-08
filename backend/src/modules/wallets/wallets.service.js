import { pool, query, queryOne } from '../../db/pool.js';
import { NotFoundError, AppError } from '../../utils/errors.js';

// Mirrors addfundwallet.asp / deductfundwallet.asp /
// addfundwallet-income.asp / addfundworkwallet-income.asp / deduct…
//
// The legacy code wrote to one of three tables depending on which page:
//   BRTRANSACTION_WALLET            — main fund wallet
//   BRTRANSACTION                   — income wallet (BR* default)
//   BRTRANSACTION_REPURCHASE_WALLET — work / repurchase wallet
// We keep the 1:1 mapping so existing reports (cash_wallet.asp,
// income_wallet.asp) continue to read the right ledger.

const WALLET_MAP = {
  fund:   { table: 'BRTRANSACTION_WALLET',            credit: 'CREDIT_FUND', debit: 'DEBIT_FUND' },
  income: { table: 'BRTRANSACTION',                   credit: 'CREDIT_INC',  debit: 'DEBIT_INC' },
  work:   { table: 'BRTRANSACTION_REPURCHASE_WALLET', credit: 'CREDIT_WORK', debit: 'DEBIT_WORK' },
};

async function ensureMember(memberCode) {
  const m = await queryOne('SELECT `memb_code` FROM `Entry` WHERE `memb_code` = ?', [memberCode]);
  if (!m) throw new NotFoundError(`Member ${memberCode} not found`);
}

export const WalletsService = {
  walletKinds: () => Object.keys(WALLET_MAP),

  async credit({ wallet, memberCode, amount, remark }) {
    const cfg = WALLET_MAP[wallet];
    if (!cfg) throw new AppError('Unknown wallet kind', 400, 'bad_wallet');
    if (amount <= 0) throw new AppError('Amount must be positive', 400, 'bad_amount');
    await ensureMember(memberCode);

    const [r] = await pool.execute(
      `INSERT INTO \`${cfg.table}\`
        (\`memb_code\`, \`tdate\`, \`ttime\`, \`dr\`, \`cr\`, \`trans_type\`, \`remark\`, \`flag\`)
       VALUES (?, CURDATE(), NOW(), 0, ?, ?, ?, 'Y')`,
      [memberCode, amount, cfg.credit, remark || 'BY FUND CREDIT'],
    );
    return { ok: true, transId: r.insertId, wallet, transType: cfg.credit };
  },

  async debit({ wallet, memberCode, amount, remark }) {
    const cfg = WALLET_MAP[wallet];
    if (!cfg) throw new AppError('Unknown wallet kind', 400, 'bad_wallet');
    if (amount <= 0) throw new AppError('Amount must be positive', 400, 'bad_amount');
    await ensureMember(memberCode);

    // Legacy SQL did NOT enforce sufficient-balance checks. We add a soft
    // check via current balance (sum CR - sum DR) and refuse to overdraw.
    const balRow = await queryOne(
      `SELECT IFNULL(SUM(\`cr\`),0) - IFNULL(SUM(\`dr\`),0) AS bal
       FROM \`${cfg.table}\` WHERE \`memb_code\` = ? AND \`flag\` = 'Y'`,
      [memberCode],
    );
    const bal = Number(balRow?.bal ?? 0);
    if (bal < amount) {
      throw new AppError(`Insufficient ${wallet} wallet balance (have ${bal})`, 409, 'insufficient_funds');
    }

    const [r] = await pool.execute(
      `INSERT INTO \`${cfg.table}\`
        (\`memb_code\`, \`tdate\`, \`ttime\`, \`dr\`, \`cr\`, \`trans_type\`, \`remark\`, \`flag\`)
       VALUES (?, CURDATE(), NOW(), ?, 0, ?, ?, 'Y')`,
      [memberCode, amount, cfg.debit, remark || 'BY FUND DEBIT'],
    );
    return { ok: true, transId: r.insertId, wallet, transType: cfg.debit, balanceAfter: bal - amount };
  },

  async balance(memberCode) {
    const out = {};
    for (const [k, cfg] of Object.entries(WALLET_MAP)) {
      const r = await queryOne(
        `SELECT IFNULL(SUM(\`cr\`),0) AS cr, IFNULL(SUM(\`dr\`),0) AS dr
         FROM \`${cfg.table}\` WHERE \`memb_code\` = ? AND \`flag\` = 'Y'`,
        [memberCode],
      );
      out[k] = {
        credit: Number(r?.cr ?? 0),
        debit:  Number(r?.dr ?? 0),
        balance: Number((r?.cr ?? 0) - (r?.dr ?? 0)),
      };
    }
    return out;
  },

  async ledger({ wallet, memberCode, limit = 100, offset = 0 }) {
    const cfg = WALLET_MAP[wallet];
    if (!cfg) throw new AppError('Unknown wallet kind', 400, 'bad_wallet');
    await ensureMember(memberCode);
    return query(
      `SELECT \`SRNO\`, \`tdate\`, \`ttime\`, \`dr\`, \`cr\`, \`trans_type\`, \`remark\`, \`flag\`
       FROM \`${cfg.table}\`
       WHERE \`memb_code\` = ?
       ORDER BY \`SRNO\` DESC
       LIMIT ? OFFSET ?`,
      [memberCode, Number(limit), Number(offset)],
    );
  },
};
