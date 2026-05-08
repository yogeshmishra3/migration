// Vercel serverless catch-all for /api/*. Wraps the existing Express app so we
// don't have to fork the route logic — same `buildApp()` we use for local dev.
//
// Routing: vercel.json rewrites /api/(.*) → /api/index. Vercel preserves the
// original request URL on req.url when rewriting to a function, so Express
// sees `/api/auth/login` and routes through the mounted /api/auth router.
//
// Cold start ≈ 2s (mssql pool connect). Subsequent warm requests reuse the app.

import { buildApp } from '../backend/src/app.js';

const app = buildApp();

export default function handler(req, res) {
  return app(req, res);
}
