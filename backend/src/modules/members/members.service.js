import { pool, query, queryOne } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';
import { auditLog } from '../../middleware/audit.js';

// `Entry` is the central member table (~80 columns). We expose a curated
// projection here — never `SELECT *` to the API. Columns chosen by reading
// adminmenu.asp, kyc_request.asp, blockid.asp, adminedit_registration.asp.

const MEMBER_COLUMNS = [
  'memb_code', 'Spon_Code', 'Plac_Code', 'Place', 'Reg_Date',
  'Memb_Name', 'username', 'EMail', 'Mobile_No',
  'M_COUNTRY', 'State', 'City', 'Pin_Code',
  'authrised', 'M_Status', 'FLAG', 'verify_flag',
  'product', 'PLAN_STATUS', 'last_log_in',
];
const COL_LIST = MEMBER_COLUMNS.map(c => `\`${c}\``).join(', ');

export const MembersService = {
  async list({ q, status, limit = 50, offset = 0 }) {
    const where = [];
    const params = [];
    if (q) {
      where.push('(`username` LIKE ? OR `Memb_Name` LIKE ? OR `EMail` LIKE ? OR `Mobile_No` LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    if (status) {
      where.push('`authrised` = ?');
      params.push(status);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [rows, totalRow] = await Promise.all([
      query(
        `SELECT ${COL_LIST} FROM \`Entry\` ${whereSql} ORDER BY \`memb_code\` DESC LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(`SELECT COUNT(*) AS c FROM \`Entry\` ${whereSql}`, params),
    ]);

    return { rows, total: Number(totalRow?.c ?? 0), limit, offset };
  },

  async getById(membCode) {
    const row = await queryOne(
      `SELECT ${COL_LIST} FROM \`Entry\` WHERE \`memb_code\` = ? LIMIT 1`,
      [membCode],
    );
    if (!row) throw new NotFoundError('Member not found');
    return row;
  },

  // Mirrors the FLAG toggle in blockid.asp: 'B' = blocked, 'U' = unblocked.
  // We keep the same column / value semantics so legacy reports keep working.
  async setBlockStatus(membCode, blocked, remark = null) {
    const flag = blocked ? 'B' : 'U';
    const result = await pool.execute(
      'UPDATE `Entry` SET `FLAG` = ?, `REMARK` = COALESCE(?, `REMARK`) WHERE `memb_code` = ?',
      [flag, remark, membCode],
    );
    return { affected: result[0].affectedRows };
  },
};

export const auditMemberMutation = (action) => auditLog({ action, target: 'Entry' });
