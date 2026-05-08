import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { config } from './config/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// migration/backend/src/app.js → migration/frontend/dist
const FRONTEND_DIST = path.resolve(__dirname, '..', '..', 'frontend', 'dist');

import authRoutes         from './modules/auth/auth.routes.js';
import dashboardRoutes    from './modules/dashboard/dashboard.routes.js';
import membersRoutes      from './modules/members/members.routes.js';
import settingsRoutes     from './modules/settings/settings.routes.js';
import kycRoutes          from './modules/kyc/kyc.routes.js';
import fundRequestsRoutes from './modules/fund-requests/fund-requests.routes.js';
import withdrawalsRoutes  from './modules/withdrawals/withdrawals.routes.js';
import bankRoutes         from './modules/bank/bank.routes.js';
import incomeRoutes       from './modules/income/income.routes.js';
import pinsRoutes         from './modules/pins/pins.routes.js';
import productsRoutes     from './modules/products/products.routes.js';
import donationsRoutes    from './modules/donations/donations.routes.js';
import walletsRoutes      from './modules/wallets/wallets.routes.js';
import rawRoutes          from './modules/raw/raw.routes.js';

export function buildApp() {
  const app = express();

  // Trust the first proxy (typical for Nginx / load balancer setups). This is
  // required so rate-limit and req.ip see the real client address.
  app.set('trust proxy', 1);

  // helmet's default contentSecurityPolicy blocks inline scripts the Vite build
  // emits — disable just CSP, keep the rest of helmet's protections.
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cors({
    origin: config.corsOrigins,
    credentials: true,
  }));
  app.use(pinoHttp({
    redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password'],
    autoLogging: { ignore: (req) => req.url === '/health' },
  }));

  app.get('/health', (_req, res) => res.json({ ok: true, env: config.env }));

  app.use('/api/auth',           authRoutes);
  app.use('/api/dashboard',      dashboardRoutes);
  app.use('/api/members',        membersRoutes);
  app.use('/api/settings',       settingsRoutes);
  app.use('/api/kyc',            kycRoutes);
  app.use('/api/fund-requests',  fundRequestsRoutes);
  app.use('/api/withdrawals',    withdrawalsRoutes);
  app.use('/api/bank',           bankRoutes);
  app.use('/api/income',         incomeRoutes);
  app.use('/api/pins',           pinsRoutes);
  app.use('/api/products',       productsRoutes);
  app.use('/api/donations',      donationsRoutes);
  app.use('/api/wallets',        walletsRoutes);
  app.use('/api/raw',            rawRoutes);

  // --- Static frontend (single-deploy mode) ----------------------------------
  // After API routes: serve the built React bundle if it exists. /api/* keeps
  // matching the routes above, everything else falls through to index.html so
  // client-side routing (react-router) works on direct URL hits.
  if (fs.existsSync(FRONTEND_DIST)) {
    app.use(express.static(FRONTEND_DIST, { maxAge: '1h', index: false }));
    app.get(/^(?!\/api\/|\/health$).*/, (_req, res, next) => {
      const indexHtml = path.join(FRONTEND_DIST, 'index.html');
      if (fs.existsSync(indexHtml)) return res.sendFile(indexHtml);
      next();
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
