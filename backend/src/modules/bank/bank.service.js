import { pool, query, queryOne } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';

// `bankdtl` is keyed by srno, with memb_code linking to Entry. A member may
// have at most one row in practice, but the table doesn't enforce uniqueness,
// so the API treats it as a list. Matches bankdtl.asp / adminedit_bank.asp /
// DeleteBank.asp behaviour.

const COLS = [
  'srno', 'memb_code', 'ac_name', 'ac_no', 'bk_name', 'bk_branch', 'bk_ifsc',
  'debit_card_no', 'btc_ac', 'eth_ac', 'trx_ac', 'ac_type', 'FLAG', 'ttime',
];
const SELECT_LIST = COLS.map(c => `\`${c}\``).join(', ');

const EDITABLE = new Set([
  'ac_name', 'ac_no', 'bk_name', 'bk_branch', 'bk_ifsc', 'debit_card_no',
  'btc_ac', 'eth_ac', 'trx_ac', 'ac_type', 'FLAG',
]);

export const BankService = {
  async listForMember(membCode) {
    return query(
      `SELECT ${SELECT_LIST} FROM \`bankdtl\` WHERE \`memb_code\` = ? ORDER BY \`srno\` DESC`,
      [membCode],
    );
  },

  async getOne(srno) {
    const row = await queryOne(
      `SELECT ${SELECT_LIST} FROM \`bankdtl\` WHERE \`srno\` = ?`,
      [srno],
    );
    if (!row) throw new NotFoundError('Bank record not found');
    return row;
  },

  async create(membCode, body) {
    const keys = Object.keys(body).filter(k => EDITABLE.has(k));
    const cols = ['memb_code', 'ttime', ...keys];
    const placeholders = ['?', 'NOW()', ...keys.map(() => '?')];
    const vals = [membCode, ...keys.map(k => body[k])];

    const colSql = cols.map(c => `\`${c}\``).join(', ');
    const [result] = await pool.execute(
      `INSERT INTO \`bankdtl\` (${colSql}) VALUES (${placeholders.join(', ')})`,
      vals,
    );
    return this.getOne(result.insertId);
  },

  async update(srno, body) {
    const keys = Object.keys(body).filter(k => EDITABLE.has(k));
    if (!keys.length) return this.getOne(srno);
    const setSql = keys.map(k => `\`${k}\` = ?`).join(', ');
    const vals = keys.map(k => body[k]);
    const [result] = await pool.execute(
      `UPDATE \`bankdtl\` SET ${setSql} WHERE \`srno\` = ?`,
      [...vals, srno],
    );
    if (!result.affectedRows) throw new NotFoundError('Bank record not found');
    return this.getOne(srno);
  },

  async remove(srno) {
    const [result] = await pool.execute(
      'DELETE FROM `bankdtl` WHERE `srno` = ?',
      [srno],
    );
    if (!result.affectedRows) throw new NotFoundError('Bank record not found');
    return { ok: true };
  },
};
