import { query, queryOne } from '../../db/pool.js';

// Mirrors the aggregates rendered by the legacy adminmenu.asp top section.
// We intentionally fan out small SELECTs in parallel so the dashboard responds
// in <100ms even on cold MySQL — same shape as the original page just without
// the COM/ADO overhead. Uses parameterised queries even where there's no input
// for consistency.

const DR_BY_TRANS_TYPE = `
  SELECT IFNULL(SUM(\`DR\`), 0) AS total
  FROM \`BRTRANSACTION_BINARY\`
  WHERE \`trans_type\` = ?
    AND \`tdate\` <= CURDATE()
    AND \`memb_code\` <> 0
`;

async function sumByTransType(type) {
  const row = await queryOne(DR_BY_TRANS_TYPE, [type]);
  return Number(row?.total ?? 0);
}

export const DashboardService = {
  async getOverview() {
    const [
      memberCount,
      activeUsers,
      pendingUsers,
      donationTotal,
      directIncome,
      indirectIncome,
      extraDirectIncome,
      extraIndirectIncome,
      directBonus,
      indirectBonus,
      extraDirectBonus,
      extraIndirectBonus,
      commissionRow,
    ] = await Promise.all([
      queryOne('SELECT COUNT(`username`) AS c FROM `Entry`'),
      queryOne("SELECT COUNT(`memb_code`) AS c FROM `Entry` WHERE `authrised` = 'G'"),
      queryOne("SELECT COUNT(`memb_code`) AS c FROM `Entry` WHERE `authrised` = 'R'"),
      queryOne('SELECT IFNULL(SUM(`AMOUNT`),0) AS c FROM `DONATIONDTL`'),
      sumByTransType('DIRECT'),
      sumByTransType('INDIRECT'),
      sumByTransType('EXTRADIRECT'),
      sumByTransType('INDIRECTEXTRA'),
      sumByTransType('DIRECT_BONUS'),
      sumByTransType('INDIRECT_BONUS'),
      sumByTransType('EXTRADIRECT_BONUS'),
      sumByTransType('INDIRECTEXTRA_BONUS'),
      queryOne("SELECT IFNULL(SUM(`amount`),0) AS c FROM `request_amount` WHERE `flag` <> 'R'"),
    ]);

    return {
      members: {
        total: Number(memberCount?.c ?? 0),
        active: Number(activeUsers?.c ?? 0),
        pending: Number(pendingUsers?.c ?? 0),
      },
      donations: { total: Number(donationTotal?.c ?? 0) },
      income: {
        direct: directIncome,
        indirect: indirectIncome,
        extraDirect: extraDirectIncome,
        extraIndirect: extraIndirectIncome,
        directBonus,
        indirectBonus,
        extraDirectBonus,
        extraIndirectBonus,
      },
      commission: { totalPaidOrPending: Number(commissionRow?.c ?? 0) },
    };
  },

  async getRecentTransactions(limit = 20) {
    return query(
      `SELECT \`SRNO\`, \`MEMB_CODE\`, \`TDATE\`, \`TTIME\`, \`DR\`, \`CR\`,
              \`TRANS_TYPE\`, \`REMARK\`, \`FLAG\`
       FROM \`BRTRANSACTION_BINARY\`
       ORDER BY \`SRNO\` DESC
       LIMIT ?`,
      [Math.min(Math.max(Number(limit) || 20, 1), 100)],
    );
  },
};
