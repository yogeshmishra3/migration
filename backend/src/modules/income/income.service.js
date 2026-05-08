import { query, queryOne } from '../../db/pool.js';

// Consolidates the 16+ legacy report files (directincrpt.asp,
// IndirectBNrpt.asp, levelincrpt.asp, series1-inc-rpt.asp … series8-inc-rpt.asp,
// rewardincomerpt.asp, etc.) into one parameterised endpoint.
//
// All these legacy reports filter `BRTRANSACTION_BINARY` by `trans_type`
// and an optional date / member range. The naming convention in the data
// (snake-case + UPPERCASE values) is preserved 1:1.

const TRANS_TYPE_MAP = {
  // bonus + non-bonus pairs from adminmenu.asp aggregates
  'direct':                'DIRECT',
  'indirect':              'INDIRECT',
  'extra-direct':          'EXTRADIRECT',
  'extra-indirect':        'INDIRECTEXTRA',
  'direct-bonus':          'DIRECT_BONUS',
  'indirect-bonus':        'INDIRECT_BONUS',
  'extra-direct-bonus':    'EXTRADIRECT_BONUS',
  'extra-indirect-bonus':  'INDIRECTEXTRA_BONUS',
  // additional flavours seen in legacy report SQL
  'level':                 'LEVEL',
  'level-roi':             'LEVELROI',
  'passive':               'PASSIVE',
  'prompt-level':          'PROMPTLEVEL',
  'reward':                'REWARD',
  'spinner':               'SPINNER',
  'roi':                   'ROI',
  'roi-booster':           'ROI+BOOSTER',
  'binary':                'BINARY',
  // series 1..8 — `series<N>-inc-rpt.asp`
  'series-1':              'SERIES1',
  'series-2':              'SERIES2',
  'series-3':              'SERIES3',
  'series-4':              'SERIES4',
  'series-5':              'SERIES5',
  'series-6':              'SERIES6',
  'series-7':              'SERIES7',
  'series-8':              'SERIES8',
};

export const INCOME_TYPES = Object.keys(TRANS_TYPE_MAP);

export const IncomeService = {
  // GET /api/income?type=<key>&dateFrom=&dateTo=&memberCode=&limit=&offset=
  async list({ type, dateFrom, dateTo, memberCode, limit = 100, offset = 0 }) {
    // Accept either a lowercase mapped key (`direct`) or the raw legacy
    // trans_type value (`DIRECT`). Missing → empty result with the catalog of
    // valid types so the UI can render a "select a type" hint.
    let transType = null;
    if (type) {
      const k = String(type).toLowerCase();
      transType = TRANS_TYPE_MAP[k] || String(type).toUpperCase();
    }
    if (!transType) {
      return { type: type ?? null, transType: null, rows: [], total: 0, sum: 0, limit, offset, availableTypes: INCOME_TYPES };
    }
    const where = ['b.`trans_type` = ?', 'b.`memb_code` <> 0'];
    const params = [transType];
    if (dateFrom) { where.push('b.`tdate` >= ?'); params.push(dateFrom); }
    if (dateTo)   { where.push('b.`tdate` <= ?'); params.push(dateTo); }
    if (memberCode) { where.push('b.`memb_code` = ?'); params.push(memberCode); }
    const whereSql = where.join(' AND ');

    const [rows, totalRow, sumRow] = await Promise.all([
      query(
        `SELECT b.\`SRNO\`, b.\`MEMB_CODE\`, b.\`TDATE\`, b.\`TTIME\`,
                b.\`DR\`, b.\`CR\`, b.\`TRANS_TYPE\`, b.\`REMARK\`,
                b.\`FLAG\`, b.\`RCODE\`,
                e.\`username\`, e.\`Memb_Name\` AS memb_name
         FROM \`BRTRANSACTION_BINARY\` b
         LEFT JOIN \`Entry\` e ON e.\`memb_code\` = b.\`MEMB_CODE\`
         WHERE ${whereSql}
         ORDER BY b.\`SRNO\` DESC
         LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      ),
      queryOne(`SELECT COUNT(*) AS c FROM \`BRTRANSACTION_BINARY\` b WHERE ${whereSql}`, params),
      queryOne(`SELECT IFNULL(SUM(b.\`DR\`),0) AS s FROM \`BRTRANSACTION_BINARY\` b WHERE ${whereSql}`, params),
    ]);

    return {
      type, transType,
      total: Number(totalRow?.c ?? 0),
      sum: Number(sumRow?.s ?? 0),
      rows, limit, offset,
    };
  },

  async memberSummary(memberCode) {
    // total earned per trans_type for one member (TotalEarningrpt.asp shape)
    return query(
      `SELECT \`trans_type\`,
              IFNULL(SUM(\`DR\`),0) AS total_dr,
              IFNULL(SUM(\`CR\`),0) AS total_cr,
              COUNT(*)              AS trans_count
       FROM \`BRTRANSACTION_BINARY\`
       WHERE \`MEMB_CODE\` = ?
       GROUP BY \`trans_type\`
       ORDER BY total_dr DESC`,
      [memberCode],
    );
  },
};
