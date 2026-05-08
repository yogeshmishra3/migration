import { pool, query, queryOne, withTransaction } from '../../db/pool.js';
import { NotFoundError, AppError } from '../../utils/errors.js';

// `request_amount` is the withdrawal-request table.
// flag: 'N' = pending, 'Y' = paid/accepted, 'R' = rejected.
// Mirrors payoutadmin.asp / ACCEPTrequest.asp / rejectrequest.asp.

const COLS = [
  'srno', 'memb_code', 'tdate', 'amount', 'amountx', 'flag', 'TFLAG',
  'flag_date', 'remark', 'remark1', 'req_type', 'cardno', 'account_name',
  'bankac', 'btcac', 'bankname', 'bankbranch', 'micr_code', 'ifs_code',
  'pan_no', 'procressing', 'TDS', 'payableamt', 'trans_hash', 'WNO',
  'PROCESS', 'withdtype', 'WTYPE', 'COMMIT_NO', 'TDSWITHOUTPAN',
  'TRANSPORTCHRG', 'KYCSTATUS',
];
const SELECT_LIST = COLS.map(c => `r.\`${c}\``).join(', ');

export const WithdrawalsService = {
  async list({ status = 'pending', dateFrom, dateTo, q, limit = 100, offset = 0 }) {
    const where = [];
    const params = [];

    if (status === 'pending')   where.push("r.`flag` = 'N'");
    if (status === 'accepted')  where.push("r.`flag` = 'Y'");
    if (status === 'rejected')  where.push("r.`flag` = 'R'");
    if (!where.length) where.push('1=1');

    if (dateFrom) { where.push('r.`tdate` >= ?'); params.push(dateFrom); }
    if (dateTo)   { where.push('r.`tdate` <= ?'); params.push(dateTo); }
    if (q) {
      where.push('(e.`username` LIKE ? OR e.`Memb_Name` LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like);
    }
    const whereSql = where.join(' AND ');

    const [rows, totalRow] = await Promise.all([
      query(
        `SELECT ${SELECT_LIST}, e.\`username\`, e.\`Memb_Name\` AS memb_name,
                e.\`Mobile_No\`, e.\`State\`,
                b.\`ac_name\`  AS bnk_ac_name,
                b.\`ac_no\`    AS bnk_ac_no,
                b.\`bk_name\`  AS bnk_bk_name,
                b.\`bk_branch\` AS bnk_bk_branch,
                b.\`bk_ifsc\`   AS bnk_bk_ifsc
         FROM \`request_amount\` r
         INNER JOIN \`Entry\`   e ON e.\`memb_code\` = r.\`memb_code\`
         LEFT JOIN  \`bankdtl\` b ON b.\`memb_code\` = r.\`memb_code\`
         WHERE ${whereSql}
         ORDER BY r.\`tdate\` DESC, r.\`srno\` DESC
         LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(
        `SELECT COUNT(*) AS c
         FROM \`request_amount\` r
         INNER JOIN \`Entry\` e ON e.\`memb_code\` = r.\`memb_code\`
         WHERE ${whereSql}`,
        params,
      ),
    ]);

    return { rows, total: Number(totalRow?.c ?? 0), limit, offset };
  },

  // ACCEPTrequest.asp:
  //   UPDATE request_amount SET remark1=?, FLAG_DATE=NOW(), flag='Y',
  //                              AMOUNTX=? WHERE srno=?
  // We require an explicit `paidAmount` from the admin (the original silently
  // re-used Amount; we add a transaction to make the intent explicit).
  async accept(srno, { paidAmount, remark = null, transHash = null }) {
    return withTransaction(async (conn) => {
      const [[row]] = await conn.execute(
        'SELECT `srno`, `flag`, `amount` FROM `request_amount` WHERE `srno` = ? FOR UPDATE',
        [srno],
      );
      if (!row) throw new NotFoundError('Withdrawal not found');
      if (row.flag === 'Y') return { ok: true, alreadyAccepted: true };
      if (row.flag === 'R') throw new AppError('Cannot accept a rejected request', 409, 'wrong_state');
      const finalPaid = paidAmount != null ? paidAmount : row.amount;
      await conn.execute(
        `UPDATE \`request_amount\`
         SET \`flag\` = 'Y', \`flag_date\` = NOW(), \`amountx\` = ?,
             \`remark1\` = COALESCE(?, \`remark1\`),
             \`trans_hash\` = COALESCE(?, \`trans_hash\`)
         WHERE \`srno\` = ?`,
        [finalPaid, remark, transHash, srno],
      );
      return { ok: true };
    });
  },

  async reject(srno, remark = null) {
    return withTransaction(async (conn) => {
      const [[row]] = await conn.execute(
        'SELECT `srno`, `flag` FROM `request_amount` WHERE `srno` = ? FOR UPDATE',
        [srno],
      );
      if (!row) throw new NotFoundError('Withdrawal not found');
      if (row.flag === 'R') return { ok: true, alreadyRejected: true };
      if (row.flag === 'Y') throw new AppError('Cannot reject an already-accepted request', 409, 'wrong_state');
      await conn.execute(
        `UPDATE \`request_amount\`
         SET \`flag\` = 'R',
             \`flag_date\` = NOW(),
             \`remark1\` = COALESCE(?, \`remark1\`)
         WHERE \`srno\` = ?`,
        [remark, srno],
      );
      return { ok: true };
    });
  },
};
