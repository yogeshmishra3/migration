import { buildApp } from './app.js';
import { config } from './config/index.js';
import { pool } from './db/pool.js';

const app = buildApp();
const server = app.listen(config.port, () => {
  console.log(`[reallife-backend] listening on http://localhost:${config.port} (${config.env})`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully…`);
  server.close(async () => {
    try { await pool.end(); } catch { /* ignore */ }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
