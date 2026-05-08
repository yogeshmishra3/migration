import { pool, queryOne } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';

// `Setting` is a single-row config table. We expose a stable subset of the 32+
// columns that the legacy admin UI actually let admins edit. Adding more keys
// later is just a matter of extending EDITABLE.

const READABLE = [
  'srno', 'Assign_time', 'Referral_perc', 'Binary_perc', 'Capping',
  'Quick_dep_bonus', 'Quick_dep_hours', 'Reg_hours', 'Reg_mins',
  'roi', 'BTC_FLAG', 'WITH_FLAG',
  'Royalty1', 'Royalty2', 'Royalty3', 'Royalty4', 'Royalty5', 'Royalty6',
  'Income', 'COINRATE', 'sellcoinrate', 'supply',
  'COMMUNITY_TEAM', 'TOTAL_COIN_SELL', 'TODAY_COIN_SELL',
  'TDSPAN', 'TDSWOPAN', 'ProcessingChrg',
];
const READ_LIST = READABLE.map(c => `\`${c}\``).join(', ');

const EDITABLE = new Set([
  'roi', 'BTC_FLAG', 'WITH_FLAG',
  'Capping', 'Referral_perc', 'Binary_perc',
  'Quick_dep_bonus', 'Quick_dep_hours',
  'Royalty1', 'Royalty2', 'Royalty3', 'Royalty4', 'Royalty5', 'Royalty6',
  'COINRATE', 'sellcoinrate', 'TDSPAN', 'TDSWOPAN', 'ProcessingChrg',
]);

export const SettingsService = {
  async get() {
    const row = await queryOne(
      `SELECT ${READ_LIST} FROM \`Setting\` ORDER BY \`srno\` ASC LIMIT 1`,
    );
    if (!row) throw new NotFoundError('Setting row missing');
    return row;
  },

  async update(patch) {
    const keys = Object.keys(patch).filter(k => EDITABLE.has(k));
    if (!keys.length) return this.get();
    const setSql = keys.map(k => `\`${k}\` = ?`).join(', ');
    const vals = keys.map(k => patch[k]);
    await pool.execute(
      `UPDATE \`Setting\` SET ${setSql} WHERE \`srno\` = (SELECT * FROM (SELECT MIN(\`srno\`) FROM \`Setting\`) AS s)`,
      vals,
    );
    return this.get();
  },
};
