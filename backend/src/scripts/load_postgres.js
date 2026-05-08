// Reads mysql_schema.sql + mysql_seed.sql, transforms to Postgres syntax,
// and loads into Supabase via pg. Re-runnable: each table is dropped and
// recreated, then truncated and re-seeded.
//
// Run from migration/db: `node load_postgres.js`
// Reads DB creds from migration/backend/.env.

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// migration/backend/src/scripts/load_postgres.js → migration/backend/.env
import { config as dotenvConfig } from 'dotenv';
dotenvConfig({ path: path.join(__dirname, '..', '..', '.env') });

// migration/backend/src/scripts/ → migration/db/*.sql
const DB_DIR = path.join(__dirname, '..', '..', '..', 'db');
const SCHEMA_PATH = path.join(DB_DIR, 'mysql_schema.sql');
const SEED_PATH   = path.join(DB_DIR, 'mysql_seed.sql');

const SKIP_PREFIXES = [
  'SET NAMES',
  'SET FOREIGN_KEY_CHECKS',
  'SET UNIQUE_CHECKS',
  '--',
  'USE ',
];

// --- Schema transform -----------------------------------------------------

function mysqlToPgType(type) {
  let t = type.trim().toUpperCase();
  // strip UNSIGNED / ZEROFILL — Postgres has no equivalent, semantically OK.
  t = t.replace(/\b(UNSIGNED|ZEROFILL)\b/g, '').trim();
  if (/^TINYINT\b/.test(t))   return t.replace(/^TINYINT/, 'SMALLINT');
  if (/^SMALLINT\b/.test(t))  return t;
  if (/^MEDIUMINT\b/.test(t)) return t.replace(/^MEDIUMINT/, 'INTEGER');
  if (/^INT\b/.test(t) || /^INTEGER\b/.test(t)) return t.replace(/^INT\b/, 'INTEGER');
  if (/^BIGINT\b/.test(t))    return t;
  if (/^DOUBLE\b/.test(t))    return 'DOUBLE PRECISION';
  if (/^FLOAT\b/.test(t))     return 'REAL';
  if (/^REAL\b/.test(t))      return 'REAL';
  if (/^DECIMAL\b/.test(t) || /^NUMERIC\b/.test(t)) return t;
  if (/^DATETIME\b/.test(t))  return 'TIMESTAMP';
  if (/^TIMESTAMP\b/.test(t)) return 'TIMESTAMP';
  if (/^DATE\b/.test(t))      return 'DATE';
  if (/^TIME\b/.test(t))      return 'TIME';
  if (/^YEAR\b/.test(t))      return 'INTEGER';
  if (/^TINYTEXT\b/.test(t) || /^TEXT\b/.test(t) || /^MEDIUMTEXT\b/.test(t) || /^LONGTEXT\b/.test(t)) return 'TEXT';
  if (/^VARCHAR\b/.test(t) || /^CHAR\b/.test(t)) return t;
  if (/^TINYBLOB\b/.test(t) || /^BLOB\b/.test(t) || /^MEDIUMBLOB\b/.test(t) || /^LONGBLOB\b/.test(t)) return 'BYTEA';
  if (/^BIT\b/.test(t))       return 'BOOLEAN';
  if (/^JSON\b/.test(t))      return 'JSONB';
  return t;
}

function transformColumnLine(line) {
  // Match:  `colname` <TYPE...>[ NOT NULL][ AUTO_INCREMENT][ DEFAULT ...][,]
  const m = line.match(/^(\s*)`([^`]+)`\s+(.+?)(,?\s*)$/);
  if (!m) return line;
  const [, lead, name, rest, trail] = m;

  const isAutoInc = /\bAUTO_INCREMENT\b/i.test(rest);
  let cleaned = rest.replace(/\bAUTO_INCREMENT\b/gi, '').trim();
  // Pull off NOT NULL / DEFAULT if present so we can rewrite type alone.
  let nullness = '';
  if (/\bNOT NULL\b/i.test(cleaned)) { nullness = ' NOT NULL'; cleaned = cleaned.replace(/\bNOT NULL\b/i, '').trim(); }
  let defaultClause = '';
  const defM = cleaned.match(/\bDEFAULT\b\s+(.+?)$/i);
  if (defM) {
    let def = defM[1].trim();
    // Map common MySQL defaults
    if (/^CURRENT_TIMESTAMP/i.test(def)) def = 'CURRENT_TIMESTAMP';
    defaultClause = ' DEFAULT ' + def;
    cleaned = cleaned.slice(0, defM.index).trim();
  }
  const pgType = isAutoInc
    ? (/^BIGINT/i.test(cleaned) ? 'BIGSERIAL' : 'SERIAL')
    : mysqlToPgType(cleaned);

  return `${lead}"${name}" ${pgType}${nullness}${defaultClause}${trail}`;
}

function transformConstraintLine(line) {
  // PRIMARY KEY (`a`,`b`) — replace backticks with double quotes
  let l = line.replace(/`([^`]+)`/g, '"$1"');
  // UNIQUE KEY `name` ("col") → CONSTRAINT "name" UNIQUE ("col")
  l = l.replace(/^(\s*)UNIQUE\s+KEY\s+"([^"]+)"\s+\(([^)]+)\)/i,
                '$1CONSTRAINT "$2" UNIQUE ($3)');
  // KEY `name` ("col") — drop (we'll create indexes separately if needed; legacy app didn't depend on them server-side)
  l = l.replace(/^\s*KEY\s+"[^"]+"\s+\([^)]+\)\s*,?\s*$/i, '');
  return l;
}

function stripTableTrailer(line) {
  // ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  return line
    .replace(/\)\s*ENGINE=\w+(\s+DEFAULT)?\s+CHARSET=\w+(\s+COLLATE=\S+)?\s*;/i, ');')
    .replace(/\)\s*ENGINE=\w+\s*;/i, ');');
}

function transformSchema(sql) {
  const out = [];
  let inCreate = false;
  for (const raw of sql.split(/\r?\n/)) {
    let line = raw;
    if (!inCreate) {
      if (SKIP_PREFIXES.some(p => line.trimStart().toUpperCase().startsWith(p.toUpperCase()))) {
        continue;
      }
      if (/^\s*DROP TABLE/i.test(line)) {
        // DROP TABLE IF EXISTS `X`; → DROP TABLE IF EXISTS "X" CASCADE;
        out.push(line.replace(/`([^`]+)`/g, '"$1"').replace(/;\s*$/, ' CASCADE;'));
        continue;
      }
      if (/^\s*CREATE TABLE/i.test(line)) {
        inCreate = true;
        line = line.replace(/`([^`]+)`/g, '"$1"');
        out.push(line);
        continue;
      }
      out.push(line);
      continue;
    }
    // inside CREATE TABLE
    if (/^\s*\)/.test(line)) {
      // closing paren — strip MySQL trailer
      out.push(stripTableTrailer(line));
      inCreate = false;
      continue;
    }
    if (/^\s*PRIMARY\s+KEY|^\s*UNIQUE\s+KEY|^\s*KEY\s|^\s*CONSTRAINT/i.test(line)) {
      const t = transformConstraintLine(line);
      if (t.trim()) out.push(t);
      continue;
    }
    if (/^\s*`/.test(line)) {
      out.push(transformColumnLine(line));
      continue;
    }
    out.push(line);
  }
  let text = out.join('\n');
  // Tidy stray ", \n)" caused by KEY-line drops.
  text = text.replace(/,(\s*\n\s*\))/g, '$1');
  return text;
}

// --- Seed transform -------------------------------------------------------

function transformSeed(sql) {
  const out = [];
  for (const raw of sql.split(/\r?\n/)) {
    const line = raw;
    const trimmed = line.trimStart();
    if (SKIP_PREFIXES.some(p => trimmed.toUpperCase().startsWith(p.toUpperCase()))) continue;
    // Replace backticks → double quotes everywhere on data lines (TRUNCATE / INSERT / VALUES)
    out.push(line.replace(/`([^`]+)`/g, '"$1"'));
  }
  return out.join('\n');
}

// --- Tuple splitter ------------------------------------------------------
// Splits the VALUES (...),(...),(...); body into individual tuple strings,
// each surrounded by parens. Respects single-quoted strings.

function splitTuples(body) {
  const out = [];
  let depth = 0;
  let inStr = false;
  let buf = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (inStr) {
      buf += c;
      if (c === "'") {
        if (body[i + 1] === "'") { buf += "'"; i++; continue; }
        inStr = false;
      }
      continue;
    }
    if (c === "'") { inStr = true; buf += c; continue; }
    if (c === '(') { depth++; buf += c; continue; }
    if (c === ')') {
      depth--; buf += c;
      if (depth === 0) {
        const s = buf.trim();
        if (s) out.push(s);
        buf = '';
        // skip optional comma+whitespace
        while (i + 1 < body.length && /[,\s]/.test(body[i + 1])) i++;
      }
      continue;
    }
    if (depth > 0) buf += c;
  }
  return out;
}

// --- Statement splitter ---------------------------------------------------
// Token-aware split on `;` outside string literals.

function splitStatements(sql) {
  const stmts = [];
  let buf = '';
  let inStr = false;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (inStr) {
      buf += c;
      if (c === "'") {
        if (sql[i + 1] === "'") { buf += "'"; i++; continue; }
        inStr = false;
      }
      continue;
    }
    if (c === "'") { inStr = true; buf += c; continue; }
    if (c === ';') { const s = buf.trim(); if (s) stmts.push(s); buf = ''; continue; }
    buf += c;
  }
  if (buf.trim()) stmts.push(buf.trim());
  return stmts;
}

// --- Resequence SERIAL -----------------------------------------------------
// After loading data with explicit IDs, advance each SERIAL sequence past the
// max id so future inserts don't collide.

async function resequenceSerials(client) {
  const { rows } = await client.query(`
    SELECT c.relname AS table_name, a.attname AS column_name, pg_get_serial_sequence(quote_ident(c.relname), a.attname) AS seq
    FROM pg_class c
    JOIN pg_attribute a ON a.attrelid = c.oid
    JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
    WHERE c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped
      AND pg_get_expr(d.adbin, d.adrelid) LIKE 'nextval%';
  `);
  for (const r of rows) {
    if (!r.seq) continue;
    try {
      await client.query(
        `SELECT setval($1, COALESCE((SELECT MAX(${'"' + r.column_name + '"'}) FROM ${'"' + r.table_name + '"'}), 1))`,
        [r.seq],
      );
    } catch (e) {
      console.warn(`  ! resequence ${r.table_name}.${r.column_name}: ${e.message}`);
    }
  }
}

// --- Main -----------------------------------------------------------------

async function tryConnect() {
  const password = process.env.DB_PASSWORD;
  const database = process.env.DB_NAME || 'postgres';
  const host = process.env.DB_HOST;
  const port = Number(process.env.DB_PORT) || 5432;
  const user = process.env.DB_USER || 'postgres';

  // Retry the direct host a few times — IPv6 is sometimes flaky on the way out.
  let lastErr;
  for (let attempt = 1; attempt <= 4; attempt++) {
    process.stdout.write(`Attempt ${attempt}: connecting to ${host}:${port} as ${user}… `);
    try {
      const client = new pg.Client({
        host, port, user, password, database,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 15000,
      });
      await client.connect();
      console.log('connected.');
      return { client };
    } catch (e) {
      console.log(`${e.code || ''} ${e.message}`);
      lastErr = e;
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  throw lastErr;
}

async function main() {
  const { client, cfg } = await tryConnect();

  // --- Schema ---
  const rawSchema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const pgSchema = transformSchema(rawSchema);
  fs.writeFileSync(path.join(DB_DIR, 'postgres_schema.sql'), pgSchema, 'utf8');
  const schemaStmts = splitStatements(pgSchema);
  console.log(`\nSchema: ${schemaStmts.length} statements`);

  let ok = 0, fail = 0;
  for (const s of schemaStmts) {
    try {
      await client.query(s);
      ok++;
    } catch (e) {
      fail++;
      console.error(`  ✗ ${s.slice(0, 80).replace(/\s+/g, ' ')}…\n     ${e.message}`);
    }
  }
  console.log(`Schema done: ${ok} ok, ${fail} failed`);

  // --- Seed ---
  const rawSeed = fs.readFileSync(SEED_PATH, 'utf8');
  const pgSeed = transformSeed(rawSeed);
  fs.writeFileSync(path.join(DB_DIR, 'postgres_seed.sql'), pgSeed, 'utf8');
  const seedStmts = splitStatements(pgSeed);
  console.log(`\nSeed: ${seedStmts.length} statements`);

  let sok = 0, sfail = 0, retriedRows = 0, salvaged = 0;
  for (const s of seedStmts) {
    try {
      await client.query(s);
      sok++;
    } catch (e) {
      // Retry: split a multi-row INSERT into single-row INSERTs to isolate bad rows.
      const m = s.match(/^(INSERT INTO\s+"[^"]+"\s*\([^)]+\)\s+VALUES\s*)([\s\S]+)$/i);
      if (m) {
        const head = m[1];
        const tuples = splitTuples(m[2]);
        retriedRows += tuples.length;
        let rowOk = 0, rowBad = 0;
        for (const t of tuples) {
          try {
            await client.query(head + t);
            rowOk++;
          } catch (e2) {
            rowBad++;
            if (rowBad <= 2) {
              console.error(`     ! row failed: ${e2.message}\n       ${t.slice(0, 120).replace(/\s+/g, ' ')}…`);
            }
          }
        }
        if (rowOk > 0) {
          sok++;
          salvaged += rowOk;
          console.log(`  ~ ${s.slice(0, 60).replace(/\s+/g, ' ')}…  salvaged ${rowOk}/${tuples.length} rows`);
        } else {
          sfail++;
          console.error(`  ✗ ${s.slice(0, 80).replace(/\s+/g, ' ')}…\n     all rows failed`);
        }
      } else {
        sfail++;
        console.error(`  ✗ ${s.slice(0, 80).replace(/\s+/g, ' ')}…\n     ${e.message}`);
      }
    }
  }
  console.log(`Seed done: ${sok} ok, ${sfail} failed, ${salvaged} rows salvaged out of ${retriedRows} retried`);

  // --- Resequence SERIAL columns ---
  console.log('\nResequencing identity columns…');
  await resequenceSerials(client);

  await client.end();
  console.log('\nAll done.');
}

main().catch((e) => { console.error(e); process.exit(1); });
