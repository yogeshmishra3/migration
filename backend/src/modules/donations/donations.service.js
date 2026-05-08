import { query, queryOne } from '../../db/pool.js';

// donatehelpadmin.asp / donationreq.asp / FamilyShoppingFundReport.asp all
// read DONATIONDTL with different filters. Single endpoint, status as param.

const COLS = [
  'SRNO', 'commit_no', 'memb_code', 'tdate', 'TTIME', 'amount',
  'DONATE_THROUGH', 'COMMIT_STATUS', 'CREDIT_DATE', 'quick', 'flag',
  'plan_type', 'INV_TYPE', 'FUND_TYPE', 'FLAGSTATUS', 'paidamount',
  'inv_plan', 'plan_status', 'deposit_ac',
];
const SELECT_LIST = COLS.map(c => `d.\`${c}\``).join(', ');

export const DonationsService = {
  async list({ status, dateFrom, dateTo, memberCode, limit = 100, offset = 0 }) {
    const where = ['1=1'];
    const params = [];
    if (status === 'active')   where.push("d.`flag` = 'A'");
    if (status === 'pending')  where.push("d.`flag` = 'N'");
    if (status === 'closed')   where.push("d.`flag` = 'C'");
    if (status === 'rejected') where.push("d.`flag` = 'R'");
    if (memberCode) { where.push('d.`memb_code` = ?'); params.push(memberCode); }
    if (dateFrom)   { where.push('d.`tdate` >= ?');    params.push(dateFrom); }
    if (dateTo)     { where.push('d.`tdate` <= ?');    params.push(dateTo); }
    const whereSql = where.join(' AND ');

    const [rows, totalRow, sumRow] = await Promise.all([
      query(
        `SELECT ${SELECT_LIST}, e.\`username\`, e.\`Memb_Name\` AS memb_name
         FROM \`DONATIONDTL\` d
         LEFT JOIN \`Entry\` e ON e.\`memb_code\` = d.\`memb_code\`
         WHERE ${whereSql}
         ORDER BY d.\`SRNO\` DESC
         LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(`SELECT COUNT(*) AS c FROM \`DONATIONDTL\` d WHERE ${whereSql}`, params),
      queryOne(`SELECT IFNULL(SUM(d.\`amount\`),0) AS s FROM \`DONATIONDTL\` d WHERE ${whereSql}`, params),
    ]);

    return {
      total: Number(totalRow?.c ?? 0),
      sum: Number(sumRow?.s ?? 0),
      rows, limit, offset,
    };
  },
};
