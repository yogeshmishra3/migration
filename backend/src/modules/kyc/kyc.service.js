import { pool, query, queryOne } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';

// Mirrors kyc_request.asp's three blocks (photo / adhar / pan) — collapsed
// into a single endpoint with `?type=`. The legacy update path is in
// photoaccept.asp / photoreject.asp (UPDATE kyc SET FLAGstatus=... WHERE srno=...).

const VALID_TYPES = new Set(['photo', 'adhar', 'pan', 'bank', 'other']);

export const KycService = {
  async listPending({ type, limit = 100, offset = 0 }) {
    const where = ["k.`flagstatus` = 'N'"];
    const params = [];
    if (type) {
      where.push('k.`type` = ?');
      params.push(type);
    }
    const whereSql = where.join(' AND ');

    const [rows, totalRow] = await Promise.all([
      query(
        `SELECT k.\`srno\`, k.\`memb_code\`, k.\`type\`, k.\`kyctdate\`, k.\`flagstatus\`,
                k.\`photo\`, k.\`Adhar_card\`, k.\`pan_card\`,
                k.\`bank_pass\`, k.\`cancle_check\`, k.\`addressproof\`, k.\`birthcertificate\`,
                e.\`username\`, e.\`Memb_Name\` AS memb_name
         FROM \`kyc\` k
         INNER JOIN \`Entry\` e ON e.\`memb_code\` = k.\`memb_code\`
         WHERE ${whereSql}
         ORDER BY k.\`kyctdate\` DESC, k.\`srno\` DESC
         LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(`SELECT COUNT(*) AS c FROM \`kyc\` k WHERE ${whereSql}`, params),
    ]);

    return { rows, total: Number(totalRow?.c ?? 0), limit, offset };
  },

  async approve(srno, remark = null) {
    const row = await queryOne('SELECT `srno` FROM `kyc` WHERE `srno` = ?', [srno]);
    if (!row) throw new NotFoundError('KYC request not found');
    await pool.execute(
      "UPDATE `kyc` SET `flagstatus` = 'Y', `kycremark` = COALESCE(?, `kycremark`) WHERE `srno` = ?",
      [remark, srno],
    );
    return { ok: true };
  },

  async reject(srno, remark = null) {
    const row = await queryOne('SELECT `srno` FROM `kyc` WHERE `srno` = ?', [srno]);
    if (!row) throw new NotFoundError('KYC request not found');
    await pool.execute(
      "UPDATE `kyc` SET `flagstatus` = 'R', `kycremark` = COALESCE(?, `kycremark`) WHERE `srno` = ?",
      [remark, srno],
    );
    return { ok: true };
  },
};

export const KYC_TYPES = [...VALID_TYPES];
