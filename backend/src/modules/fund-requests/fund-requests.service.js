import { pool, query, queryOne } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';

// Mirrors the legacy report stack:
//   Fundrequestrpt.asp           — pending (flagstatus='N' or '')
//   confirmfundrequestrptNEW.asp — confirmed (flagstatus='Y')
//   Rejectfundrequestrpt.asp     — rejected (flagstatus='R')
//   Fundrequestusdtrpt.asp + …   — same with payment_method/SAVETYPE filter
// Single endpoint, status passed as query param.

const COLS = [
  'srno', 'memb_code', 'bk_name', 'ac_no', 'sender_name', 'Amount',
  'payment_method', 'Description', 'rpath', 'tdate', 'flagstatus',
  'UTR', 'UPIADD', 'ratetype', 'remark', 'Transaction_id', 'SAVETYPE',
];
const SELECT_LIST = COLS.map(c => `f.\`${c}\``).join(', ');

export const FundRequestsService = {
  async list({ status, currency, dateFrom, dateTo, q, limit = 100, offset = 0 }) {
    const where = ['1=1'];
    const params = [];

    // Original used flagstatus values: '' / 'N' = pending, 'Y' = confirmed,
    // 'R' = rejected. We default to pending if nothing supplied.
    if (status === 'pending')   where.push("(f.`flagstatus` = '' OR f.`flagstatus` IS NULL OR f.`flagstatus` = 'N')");
    if (status === 'confirmed') where.push("f.`flagstatus` = 'Y'");
    if (status === 'rejected')  where.push("f.`flagstatus` = 'R'");

    if (currency) {
      // legacy SAVETYPE / payment_method holds 'USDT' / 'TRX' / 'UPI' / 'BANK' …
      where.push('(f.`payment_method` = ? OR f.`SAVETYPE` = ?)');
      params.push(currency, currency);
    }
    if (dateFrom) { where.push('f.`tdate` >= ?'); params.push(dateFrom); }
    if (dateTo)   { where.push('f.`tdate` <= ?'); params.push(dateTo); }
    if (q) {
      where.push('(e.`username` LIKE ? OR e.`Memb_Name` LIKE ? OR f.`UTR` LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    const whereSql = where.join(' AND ');

    const [rows, totalRow] = await Promise.all([
      query(
        `SELECT ${SELECT_LIST}, e.\`username\`, e.\`Memb_Name\` AS memb_name
         FROM \`fundrequest\` f
         INNER JOIN \`Entry\` e ON e.\`memb_code\` = f.\`memb_code\`
         WHERE ${whereSql}
         ORDER BY f.\`tdate\` DESC, f.\`srno\` DESC
         LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(
        `SELECT COUNT(*) AS c
         FROM \`fundrequest\` f
         INNER JOIN \`Entry\` e ON e.\`memb_code\` = f.\`memb_code\`
         WHERE ${whereSql}`,
        params,
      ),
    ]);

    return { rows, total: Number(totalRow?.c ?? 0), limit, offset };
  },

  async confirm(srno, remark = null) {
    const row = await queryOne(
      "SELECT `srno`, `flagstatus` FROM `fundrequest` WHERE `srno` = ?",
      [srno],
    );
    if (!row) throw new NotFoundError('Fund request not found');
    if (row.flagstatus === 'Y') return { ok: true, alreadyConfirmed: true };
    await pool.execute(
      "UPDATE `fundrequest` SET `flagstatus` = 'Y', `remark` = COALESCE(?, `remark`) WHERE `srno` = ?",
      [remark, srno],
    );
    return { ok: true };
  },

  async reject(srno, remark = null) {
    const row = await queryOne(
      "SELECT `srno`, `flagstatus` FROM `fundrequest` WHERE `srno` = ?",
      [srno],
    );
    if (!row) throw new NotFoundError('Fund request not found');
    await pool.execute(
      "UPDATE `fundrequest` SET `flagstatus` = 'R', `remark` = COALESCE(?, `remark`) WHERE `srno` = ?",
      [remark, srno],
    );
    return { ok: true };
  },
};
