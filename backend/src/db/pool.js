// Tri-driver pool. Reads `config.db.kind`:
//   - 'mysql'    → mysql2/promise (default; matches the 1:1 schema port)
//   - 'postgres' → pg with mysql2-compat shim (backticks→quotes, ?→$N, IFNULL→COALESCE, CURDATE()→CURRENT_DATE)
//   - 'mssql'    → mssql/tedious with mysql2-compat shim (backticks→[brackets], ?→@pN,
//                  IFNULL→ISNULL, NOW()→GETDATE(), CURDATE()→CAST(GETDATE() AS DATE),
//                  LIMIT N OFFSET M → OFFSET M ROWS FETCH NEXT N ROWS ONLY)
//
// Service modules write mysql2-style SQL; for Postgres / SQL Server we
// translate at the boundary. Keeps the rest of the codebase identical.

import { config } from '../config/index.js';

const kind = (config.db.kind || 'mysql').toLowerCase();

let _pool;
let _query;
let _queryOne;
let _withTransaction;
let _escapeId;

if (kind === 'postgres') {
  const pg = (await import('pg')).default;
  pg.types.setTypeParser(1700, (v) => v == null ? null : Number(v));
  pg.types.setTypeParser(20,   (v) => v == null ? null : Number(v));
  pg.types.setTypeParser(701,  (v) => v == null ? null : Number(v));
  pg.types.setTypeParser(700,  (v) => v == null ? null : Number(v));

  const pgPool = new pg.Pool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    max: config.db.connectionLimit,
    ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
  });

  function translateSql(sql) {
    let out = '';
    let p = 0;
    for (let i = 0; i < sql.length; i++) {
      const ch = sql[i];
      if (ch === "'") {
        out += ch; i++;
        while (i < sql.length) {
          if (sql[i] === "'") {
            if (sql[i + 1] === "'") { out += "''"; i += 2; continue; }
            out += "'"; break;
          }
          out += sql[i]; i++;
        }
        continue;
      }
      if (ch === '`') {
        out += '"';
        i++;
        while (i < sql.length && sql[i] !== '`') { out += sql[i]; i++; }
        out += '"';
        continue;
      }
      if (ch === '?') { out += '$' + (++p); continue; }
      out += ch;
    }
    out = out.replace(/\bIFNULL\s*\(/gi, 'COALESCE(');
    out = out.replace(/\bCURDATE\s*\(\s*\)/gi, 'CURRENT_DATE');
    return out;
  }

  function shape(r) {
    const rows = r.rows || [];
    Object.defineProperty(rows, 'affectedRows', { value: r.rowCount ?? 0, enumerable: false });
    Object.defineProperty(rows, 'insertId',     { value: 0, enumerable: false });
    return [rows, r.fields];
  }

  function executor(client) {
    return async (sql, params = []) => shape(await client.query(translateSql(sql), params));
  }

  _pool = {
    execute: async (sql, params = []) => executor(pgPool)(sql, params),
    end: () => pgPool.end(),
    getConnection: async () => {
      const c = await pgPool.connect();
      const e = executor(c);
      return {
        execute: e, query: e,
        beginTransaction: async () => { await c.query('BEGIN'); },
        commit:           async () => { await c.query('COMMIT'); },
        rollback:         async () => { await c.query('ROLLBACK'); },
        release: () => c.release(),
      };
    },
  };

  _escapeId = (n) => Array.isArray(n) ? n.map(_escapeId).join('.') : '"' + String(n).replace(/"/g, '""') + '"';
} else if (kind === 'mssql') {
  // --- SQL Server (live GoDaddy box) -------------------------------------
  const mssql = (await import('mssql')).default;
  const mssqlPool = new mssql.ConnectionPool({
    server:   config.db.host,
    port:     config.db.port,
    database: config.db.database,
    user:     config.db.user,
    password: config.db.password,
    options:  { encrypt: false, trustServerCertificate: true, enableArithAbort: true },
    pool:     { max: config.db.connectionLimit, min: 0, idleTimeoutMillis: 30000 },
    connectionTimeout: 15000,
    requestTimeout:    30000,
  });
  await mssqlPool.connect();

  function translateSql(sqlText) {
    // Pass 1: walk char-by-char to convert ? → @pN and `id` → [id], skipping string literals.
    let out = '';
    let pIdx = 0;
    for (let i = 0; i < sqlText.length; i++) {
      const ch = sqlText[i];
      if (ch === "'") {
        out += ch; i++;
        while (i < sqlText.length) {
          if (sqlText[i] === "'") {
            if (sqlText[i + 1] === "'") { out += "''"; i += 2; continue; }
            out += "'"; break;
          }
          out += sqlText[i]; i++;
        }
        continue;
      }
      if (ch === '`') {
        out += '['; i++;
        while (i < sqlText.length && sqlText[i] !== '`') { out += sqlText[i]; i++; }
        out += ']';
        continue;
      }
      if (ch === '?') { out += '@p' + (++pIdx); continue; }
      out += ch;
    }
    // Pass 2: function-name swaps (case-insensitive).
    out = out.replace(/\bIFNULL\s*\(/gi, 'ISNULL(');
    out = out.replace(/\bCURDATE\s*\(\s*\)/gi, 'CAST(GETDATE() AS DATE)');
    out = out.replace(/\bNOW\s*\(\s*\)/gi, 'GETDATE()');
    // Pass 3: paginate.
    //   LIMIT N OFFSET M → OFFSET M ROWS FETCH NEXT N ROWS ONLY (requires ORDER BY)
    //   LIMIT N (with ORDER BY)  → OFFSET 0 ROWS FETCH NEXT N ROWS ONLY
    //   LIMIT N (without ORDER BY) → SELECT TOP N (... no LIMIT clause)
    out = out.replace(/LIMIT\s+(@p\d+)\s+OFFSET\s+(@p\d+)/gi,
                      'OFFSET $2 ROWS FETCH NEXT $1 ROWS ONLY');
    const hasOrderBy = /\bORDER\s+BY\b/i.test(out);
    if (hasOrderBy) {
      out = out.replace(/LIMIT\s+(@p\d+)\b(?!\s*ROWS)/gi,
                        'OFFSET 0 ROWS FETCH NEXT $1 ROWS ONLY');
      out = out.replace(/LIMIT\s+(\d+)\b(?!\s*ROWS)/gi,
                        'OFFSET 0 ROWS FETCH NEXT $1 ROWS ONLY');
    } else {
      // No ORDER BY → use TOP, which doesn't need one.
      // Match: SELECT [DISTINCT] <columns> ... LIMIT N → SELECT [DISTINCT] TOP N <columns> ...
      out = out.replace(/^(\s*SELECT\s+(?:DISTINCT\s+)?)([\s\S]*?)\s+LIMIT\s+(@p\d+|\d+)\s*$/i,
                        '$1TOP $3 $2');
    }
    // Pass 4: SELECT ... FOR UPDATE → drop the suffix (T-SQL uses table hints,
    // which we don't inject yet — transactions still BEGIN/COMMIT correctly).
    out = out.replace(/\bFOR\s+UPDATE\b/gi, '');
    return out;
  }

  function shape(r) {
    const rows = r.recordset || [];
    Object.defineProperty(rows, 'affectedRows', {
      value: Array.isArray(r.rowsAffected) ? r.rowsAffected[0] : (r.rowsAffected || 0),
      enumerable: false,
    });
    Object.defineProperty(rows, 'insertId', { value: 0, enumerable: false });
    return [rows, undefined];
  }

  function makeExecutor(reqMaker) {
    return async (sqlText, params = []) => {
      const req = reqMaker();
      params.forEach((v, i) => req.input(`p${i + 1}`, v));
      const r = await req.query(translateSql(sqlText));
      return shape(r);
    };
  }

  _pool = {
    execute: async (sqlText, params = []) =>
      makeExecutor(() => mssqlPool.request())(sqlText, params),
    end: () => mssqlPool.close(),
    getConnection: async () => {
      const tx = mssqlPool.transaction();
      let started = false;
      const exec = makeExecutor(() => new mssql.Request(tx));
      return {
        execute: exec, query: exec,
        beginTransaction: async () => { await tx.begin(); started = true; },
        commit:           async () => { if (started) await tx.commit(); started = false; },
        rollback:         async () => { if (started) await tx.rollback(); started = false; },
        release:          () => {},
      };
    },
  };
  _escapeId = (n) => Array.isArray(n)
    ? n.map(_escapeId).join('.')
    : '[' + String(n).replace(/]/g, ']]') + ']';
} else {
  // --- MySQL (default) ----------------------------------------------------
  const mysql = (await import('mysql2/promise')).default;
  _pool = mysql.createPool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    connectionLimit: config.db.connectionLimit,
    waitForConnections: true,
    queueLimit: 0,
    decimalNumbers: true,
    dateStrings: false,
    timezone: 'Z',
    charset: 'utf8mb4',
    multipleStatements: false,
  });
  _escapeId = mysql.escapeId;
}

_query = async (sql, params = []) => {
  const [rows] = await _pool.execute(sql, params);
  return rows;
};
_queryOne = async (sql, params = []) => {
  const rows = await _query(sql, params);
  return rows[0] ?? null;
};
_withTransaction = async (fn) => {
  const conn = await _pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export const pool = _pool;
export const query = _query;
export const queryOne = _queryOne;
export const withTransaction = _withTransaction;
export const escapeId = _escapeId;
