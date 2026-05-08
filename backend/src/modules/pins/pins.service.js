import { pool, query, queryOne } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';

// PINDATA      — issued PINs (assigned or available)
// PINDATA_REQ  — pending requests for new PINs
// MEMB_CODE = 0 / freeID = 'Y' typically means "available, not assigned to a member"

const PIN_COLS = [
  'SRNO', 'SPON_CODE', 'PINSRNO', 'PINNO', 'MEMB_CODE', 'Plans', 'tdate',
  'OrderNo', 'Reg_date', 'freeID', 'DISPATCH', 'dispatch_date', 'qty',
  'Courier_name', 'doc_no', 'address', 'place', 'amount', 'PROD_CODE',
  'product_name', 'Remark',
];
const PIN_LIST = PIN_COLS.map(c => `\`${c}\``).join(', ');

const PIN_REQ_COLS = [
  'SRNO', 'PINNOS', 'MEMB_CODE', 'Plans', 'SendYN', 'tdate', 'ttime',
  'paymentby', 'amount', 'chddno', 'paymentdate', 'bankname', 'br_name',
  'br_city', 'dep_bank', 'dep_bankAc', 'P_VARIFY', 'P_VARIFY_DATE',
  'DIPOSIT_TO', 'prod_code', 'product_name',
];
const PIN_REQ_LIST = PIN_REQ_COLS.map(c => `\`${c}\``).join(', ');

export const PinsService = {
  // Availablepin.asp — pins not yet assigned to a real member.
  async listAvailable({ limit = 100, offset = 0 }) {
    const [rows, totalRow] = await Promise.all([
      query(
        `SELECT ${PIN_LIST} FROM \`PINDATA\`
         WHERE \`MEMB_CODE\` = 0 OR \`freeID\` = 'Y'
         ORDER BY \`SRNO\` DESC LIMIT ? OFFSET ?`,
        [Number(limit), Number(offset)],
      ),
      queryOne(
        "SELECT COUNT(*) AS c FROM `PINDATA` WHERE `MEMB_CODE` = 0 OR `freeID` = 'Y'",
      ),
    ]);
    return { rows, total: Number(totalRow?.c ?? 0), limit, offset };
  },

  // pin_issue_rept.asp — pins issued to members.
  async listIssued({ memberCode, limit = 100, offset = 0 }) {
    const where = ["`MEMB_CODE` <> 0", "(`freeID` IS NULL OR `freeID` <> 'Y')"];
    const params = [];
    if (memberCode) { where.push('`MEMB_CODE` = ?'); params.push(memberCode); }
    const whereSql = where.join(' AND ');
    const [rows, totalRow] = await Promise.all([
      query(
        `SELECT ${PIN_LIST} FROM \`PINDATA\` WHERE ${whereSql}
         ORDER BY \`SRNO\` DESC LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(`SELECT COUNT(*) AS c FROM \`PINDATA\` WHERE ${whereSql}`, params),
    ]);
    return { rows, total: Number(totalRow?.c ?? 0), limit, offset };
  },

  // pin_request_rpt.asp
  async listRequests({ verified, limit = 100, offset = 0 }) {
    const where = ['1=1'];
    const params = [];
    if (verified === 'pending')  where.push("(`P_VARIFY` IS NULL OR `P_VARIFY` = '' OR `P_VARIFY` = 'N')");
    if (verified === 'approved') where.push("`P_VARIFY` = 'Y'");
    if (verified === 'rejected') where.push("`P_VARIFY` = 'R'");
    const whereSql = where.join(' AND ');
    const [rows, totalRow] = await Promise.all([
      query(
        `SELECT ${PIN_REQ_LIST} FROM \`PINDATA_REQ\` WHERE ${whereSql}
         ORDER BY \`SRNO\` DESC LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(`SELECT COUNT(*) AS c FROM \`PINDATA_REQ\` WHERE ${whereSql}`, params),
    ]);
    return { rows, total: Number(totalRow?.c ?? 0), limit, offset };
  },

  async approveRequest(srno) {
    const [r] = await pool.execute(
      "UPDATE `PINDATA_REQ` SET `P_VARIFY` = 'Y', `P_VARIFY_DATE` = NOW() WHERE `SRNO` = ?",
      [srno],
    );
    if (!r.affectedRows) throw new NotFoundError('PIN request not found');
    return { ok: true };
  },

  async rejectRequest(srno) {
    const [r] = await pool.execute(
      "UPDATE `PINDATA_REQ` SET `P_VARIFY` = 'R', `P_VARIFY_DATE` = NOW() WHERE `SRNO` = ?",
      [srno],
    );
    if (!r.affectedRows) throw new NotFoundError('PIN request not found');
    return { ok: true };
  },

  // deletepin.asp / savedeletepin.asp
  async remove(srno) {
    const [r] = await pool.execute('DELETE FROM `PINDATA` WHERE `SRNO` = ?', [srno]);
    if (!r.affectedRows) throw new NotFoundError('PIN not found');
    return { ok: true };
  },
};
