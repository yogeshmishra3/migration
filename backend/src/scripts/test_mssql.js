// Quick connectivity + auth test for the live GoDaddy SQL Server.
import 'dotenv/config';
import sql from 'mssql';

const cfg = {
  server: 'winsome.grabweb.in',
  port: 6544,
  database: 'ReallifeEnterprises_DB',
  user: 'reallife',
  password: 'qKY0T$NYJ$3h',
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true,
  },
  connectionTimeout: 15000,
  requestTimeout: 30000,
};

console.log(`Connecting to ${cfg.server}:${cfg.port} as ${cfg.user}…`);
try {
  const pool = await sql.connect(cfg);
  console.log('Connected.');
  const r = await pool.request().query(`
    SELECT
      (SELECT COUNT(*) FROM Entry) AS members,
      (SELECT COUNT(*) FROM BRTRANSACTION_BINARY) AS income_rows,
      (SELECT COUNT(*) FROM request_amount) AS withdrawals,
      (SELECT COUNT(*) FROM sys.procedures) AS stored_procs,
      (SELECT @@VERSION) AS version`);
  console.log('Snapshot:', r.recordset[0]);

  const procs = await pool.request().query(`SELECT name FROM sys.procedures ORDER BY name`);
  console.log(`Procs (${procs.recordset.length}):`, procs.recordset.map(p => p.name).slice(0, 30).join(', '));

  await pool.close();
} catch (e) {
  console.error('FAILED:', e.code || '', e.message);
  process.exit(1);
}
