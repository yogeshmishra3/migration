import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { DashboardService } from './dashboard.service.js';

const router = Router();

router.use(requireAdmin);

router.get('/overview',
  asyncHandler(async (_req, res) => {
    res.json(await DashboardService.getOverview());
  }),
);

router.get('/recent-transactions',
  validate(z.object({ limit: z.coerce.number().int().min(1).max(100).optional() }), 'query'),
  asyncHandler(async (req, res) => {
    res.json(await DashboardService.getRecentTransactions(req.query.limit ?? 20));
  }),
);

export default router;
