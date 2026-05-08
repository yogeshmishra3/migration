import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { IncomeService, INCOME_TYPES } from './income.service.js';

const router = Router();
router.use(requireAdmin);

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

router.get('/types', (_req, res) => res.json(INCOME_TYPES));

router.get('/',
  validate(z.object({
    type:       z.string().optional(),
    dateFrom:   dateStr.optional(),
    dateTo:     dateStr.optional(),
    memberCode: z.coerce.number().int().positive().optional(),
    limit:      z.coerce.number().int().min(1).max(500).optional(),
    offset:     z.coerce.number().int().min(0).optional(),
  }), 'query'),
  asyncHandler(async (req, res) => res.json(await IncomeService.list(req.query))),
);

router.get('/member/:memberCode/summary',
  validate(z.object({ memberCode: z.coerce.number().int().positive() }), 'params'),
  asyncHandler(async (req, res) => res.json(await IncomeService.memberSummary(req.params.memberCode))),
);

export default router;
