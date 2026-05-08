// One-shot migration: bcrypt-hash any plaintext passwords in `adminpwd`.
// Safe to run multiple times — already-hashed rows are skipped.
//
// Usage:  npm run db:hash-admin

import { pool } from '../db/pool.js';
import { hashPassword, isBcryptHash } from '../utils/password.js';

async function main() {
  const [rows] = await pool.query('SELECT `srno`, `user_id`, `pwd` FROM `adminpwd`');
  let upgraded = 0, skipped = 0;
  for (const r of rows) {
    if (isBcryptHash(r.pwd)) { skipped++; continue; }
    const newHash = await hashPassword(r.pwd ?? '');
    await pool.execute('UPDATE `adminpwd` SET `pwd` = ? WHERE `srno` = ?', [newHash, r.srno]);
    console.log(`upgraded ${r.user_id}`);
    upgraded++;
  }
  console.log(`Done. upgraded=${upgraded} skipped=${skipped}`);
  await pool.end();
}

main().catch(err => { console.error(err); process.exit(1); });
