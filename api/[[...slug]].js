// Vercel serverless catch-all for /api/*. Wraps the existing Express app so we
// don't have to fork the route logic — same `buildApp()` we use for local dev.
//
// Cold start cost: ~2s for the mssql pool to connect. Subsequent warm requests
// reuse the cached app + pool.

import { buildApp } from '../backend/src/app.js';

const app = buildApp();

export default function handler(req, res) {
  return app(req, res);
}
