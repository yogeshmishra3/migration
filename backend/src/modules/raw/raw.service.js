import { query, queryOne, pool } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';

// Generic table reader for legacy report pages we haven't built bespoke
// services for. SECURITY: table names are validated against an allowlist —
// never construct identifiers from user input directly.
//
// Each entry can override displayed columns + add a default WHERE filter.

export const TABLE_CONFIG = {
  news:           { pk: 'srno',       order: 'srno DESC',     filterCol: null },
  contactdtl:     { pk: 'contact_id', order: 'contact_id DESC', filterCol: 'cont_type' },
  productdelivery:{ pk: 'srno',       order: 'srno DESC',     filterCol: null },
  deletepinbox:   { pk: 'SRNO',       order: 'tdate DESC',    filterCol: null },
  popup:          { pk: 'srno',       order: 'srno DESC',     filterCol: null },
  donationdtl:    { pk: 'srno',       order: 'srno DESC',     filterCol: null },
  fundrequest:    { pk: 'srno',       order: 'srno DESC',     filterCol: null },
  wallet_req:     { pk: 'sr_no',      order: 'sr_no DESC',    filterCol: null },
  investment_req: { pk: 'sr_no',      order: 'sr_no DESC',    filterCol: null },
  closingdtl:     { pk: 'srno',       order: 'srno DESC',     filterCol: null },
  monthpayout:    { pk: null,         order: null,            filterCol: null },
  rank_achiver:   { pk: 'srno',       order: 'srno DESC',     filterCol: null },
  series_achiver: { pk: 'srno',       order: 'srno DESC',     filterCol: null },
  enrollmentform: { pk: 'srno',       order: 'srno DESC',     filterCol: null },
};

export const RawService = {
  async list(table, { filter, limit = 100, offset = 0 } = {}) {
    const cfg = TABLE_CONFIG[table];
    if (!cfg) throw new AppError(`Table not allowed: ${table}`, 400, 'forbidden_table');

    const where = [];
    const params = [];
    if (filter && cfg.filterCol) {
      where.push(`\`${cfg.filterCol}\` = ?`);
      params.push(filter);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const orderSql = cfg.order ? `ORDER BY ${cfg.order}` : '';

    const [rows, totalRow] = await Promise.all([
      query(
        `SELECT * FROM \`${table}\` ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(`SELECT COUNT(*) AS c FROM \`${table}\` ${whereSql}`, params),
    ]);
    return { rows, total: Number(totalRow?.c ?? 0), limit, offset };
  },

  async createNews({ sub, heading, msg, type = 'news', status = 'A' }) {
    await pool.execute(
      'INSERT INTO `news` (`sub`, `heading`, `msg`, `ttime`, `type`, `status`) VALUES (?, ?, ?, NOW(), ?, ?)',
      [sub, heading, msg, type, status],
    );
    return { ok: true };
  },

  async createDelivery({ product_code, product_name, prod_cost, prod_quntity, deliverydate, delivery_status = 'PENDING', Memb_code }) {
    await pool.execute(
      `INSERT INTO \`productdelivery\`
       (\`tdate\`, \`product_code\`, \`product_name\`, \`prod_cost\`, \`prod_quntity\`, \`deliverydate\`, \`delivery_status\`, \`Flag\`, \`Memb_code\`)
       VALUES (NOW(), ?, ?, ?, ?, ?, ?, 'N', ?)`,
      [product_code, product_name, prod_cost, prod_quntity, deliverydate, delivery_status, Memb_code],
    );
    return { ok: true };
  },

  async changeAdminPassword({ srno, newPassword }) {
    const { hashPassword } = await import('../../utils/password.js');
    const hashed = await hashPassword(newPassword);
    await pool.execute('UPDATE `adminpwd` SET `pwd` = ? WHERE `srno` = ?', [hashed, srno]);
    return { ok: true };
  },
};
