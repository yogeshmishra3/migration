import { pool, query, queryOne } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';

// `Product` table — small (3 rows in source). productmanagement.asp lets
// admins CRUD product packs (used in Pin issuance and investment).
// PK is `prod_code` (varchar) — not auto-generated; admin supplies it.

const COLS = ['prod_code', 'product', 'prod_cost', 'tdate', 'bv', 'active', 'TYPEX', 'COMMPER'];
const SELECT_LIST = COLS.map(c => `\`${c}\``).join(', ');

const EDITABLE = new Set(['product', 'prod_cost', 'bv', 'active', 'TYPEX', 'COMMPER']);

export const ProductsService = {
  async list({ activeOnly }) {
    const where = activeOnly ? "WHERE `active` = 'Y'" : '';
    return query(
      `SELECT ${SELECT_LIST} FROM \`Product\` ${where} ORDER BY \`prod_code\` ASC`,
    );
  },

  async getOne(prodCode) {
    const row = await queryOne(
      `SELECT ${SELECT_LIST} FROM \`Product\` WHERE \`prod_code\` = ?`,
      [prodCode],
    );
    if (!row) throw new NotFoundError('Product not found');
    return row;
  },

  async create(body) {
    const allKeys = ['prod_code', ...Object.keys(body).filter(k => EDITABLE.has(k))];
    const cols = allKeys.map(k => `\`${k}\``).join(', ');
    const placeholders = allKeys.map(() => '?').join(', ');
    const vals = allKeys.map(k => body[k]);
    await pool.execute(
      `INSERT INTO \`Product\` (${cols}, \`tdate\`) VALUES (${placeholders}, NOW())`,
      vals,
    );
    return this.getOne(body.prod_code);
  },

  async update(prodCode, body) {
    const keys = Object.keys(body).filter(k => EDITABLE.has(k));
    if (!keys.length) return this.getOne(prodCode);
    const setSql = keys.map(k => `\`${k}\` = ?`).join(', ');
    const vals = keys.map(k => body[k]);
    const [r] = await pool.execute(
      `UPDATE \`Product\` SET ${setSql} WHERE \`prod_code\` = ?`,
      [...vals, prodCode],
    );
    if (!r.affectedRows) throw new NotFoundError('Product not found');
    return this.getOne(prodCode);
  },

  async remove(prodCode) {
    const [r] = await pool.execute('DELETE FROM `Product` WHERE `prod_code` = ?', [prodCode]);
    if (!r.affectedRows) throw new NotFoundError('Product not found');
    return { ok: true };
  },
};
