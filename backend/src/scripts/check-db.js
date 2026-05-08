// Confirms the backend can talk to MySQL and that critical tables exist with
// expected row counts. Useful first-run sanity check.

import { pool } from '../db/pool.js';

const EXPECTED = [
  'adminpwd', 'Entry', 'BRTRANSACTION', 'BRTRANSACTION_BINARY', 'PAIRDTL',
  'request_amount', 'DONATIONDTL', 'PINDATA', 'Setting', 'LEVELMAST',
];

async function main() {
  const [version] = await pool.query('SELECT VERSION() AS v');
  console.log(`MySQL: ${version[0].v}`);

  for (const t of EXPECTED) {
    try {
      const [rows] = await pool.query(`SELECT COUNT(*) AS c FROM \`${t}\``);
      console.log(`  ${t.padEnd(28)} ${rows[0].c} rows`);
    } catch (err) {
      console.log(`  ${t.padEnd(28)} MISSING (${err.code})`);
    }
  }

  await pool.end();
}

main().catch(err => { console.error(err); process.exit(1); });
