// Loads mysql_schema.sql + mysql_seed.sql into a local MySQL instance.
// Creates the database if missing, drops/recreates each table, then seeds.
// Run: `npm run db:load-mysql`
// Reads creds from migration/backend/.env (expects DB_KIND=mysql).

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_DIR = path.join(__dirname, '..', '..', '..', 'db');
const SCHEMA_PATH = path.join(DB_DIR, 'mysql_schema.sql');
const SEED_PATH   = path.join(DB_DIR, 'mysql_seed.sql');

function splitStatements(sql) {
  const stmts = [];
  let buf = '';
  let inStr = false;
  let strCh = "'";
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (inStr) {
      buf += c;
      if (c === '\\' && i + 1 < sql.length) { buf += sql[++i]; continue; }
      if (c === strCh) {
        if (sql[i + 1] === strCh) { buf += strCh; i++; continue; }
        inStr = false;
      }
      continue;
    }
    if (c === "'" || c === '"') { inStr = true; strCh = c; buf += c; continue; }
    if (c === ';') { const s = buf.trim(); if (s) stmts.push(s); buf = ''; continue; }
    buf += c;
  }
  if (buf.trim()) stmts.push(buf.trim());
  return stmts;
}

async function main() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = Number(process.env.DB_PORT) || 3306;
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'reallife_db';

  console.log(`Connecting to MySQL ${host}:${port} as ${user}…`);
  // First connect WITHOUT a database, so we can CREATE it if needed.
  const root = await mysql.createConnection({ host, port, user, password, multipleStatements: true });
  console.log('Connected.');
  await root.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  console.log(`Database ${database} ready.`);
  await root.end();

  const conn = await mysql.createConnection({ host, port, user, password, database, multipleStatements: true });

  // --- Schema ---
  const rawSchema = fs.readFileSync(SCHEMA_PATH, 'utf8');

  // MariaDB/MySQL requires every AUTO_INCREMENT column to be a key. Some
  // generated CREATE TABLE blocks omit the explicit PRIMARY KEY clause, so we
  // inject one when we detect an AUTO_INCREMENT column with no PRIMARY KEY.
  const fixedSchema = rawSchema.replace(
    /(CREATE TABLE\s+`[^`]+`\s*\()([\s\S]*?)(\)\s*ENGINE=)/gi,
    (_full, head, body, tail) => {
      if (/PRIMARY\s+KEY/i.test(body)) return head + body + tail;
      const autoCol = body.match(/`([^`]+)`\s+\w+(?:\([^)]+\))?\s+NOT NULL\s+AUTO_INCREMENT/i);
      if (!autoCol) return head + body + tail;
      const trimmed = body.replace(/,\s*$/, '');
      const newBody = `${trimmed},\n  PRIMARY KEY (\`${autoCol[1]}\`)\n`;
      return head + newBody + tail;
    }
  );
  const schemaStmts = splitStatements(fixedSchema);
  console.log(`\nSchema: ${schemaStmts.length} statements`);
  let ok = 0, fail = 0;
  for (const s of schemaStmts) {
    try { await conn.query(s); ok++; }
    catch (e) { fail++; console.error(`  ✗ ${s.slice(0, 80).replace(/\s+/g, ' ')}…\n     ${e.message}`); }
  }
  console.log(`Schema done: ${ok} ok, ${fail} failed`);

  // --- Seed ---
  const rawSeed = fs.readFileSync(SEED_PATH, 'utf8');
  const seedStmts = splitStatements(rawSeed);
  console.log(`\nSeed: ${seedStmts.length} statements`);
  let sok = 0, sfail = 0;
  for (const s of seedStmts) {
    try { await conn.query(s); sok++; }
    catch (e) { sfail++; console.error(`  ✗ ${s.slice(0, 80).replace(/\s+/g, ' ')}…\n     ${e.message}`); }
  }
  console.log(`Seed done: ${sok} ok, ${sfail} failed`);

  await conn.end();
  console.log('\nAll done.');
}

main().catch((e) => { console.error(e); process.exit(1); });
