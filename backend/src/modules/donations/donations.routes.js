import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { DonationsService } from './donations.service.js';

const router = Router();
router.use(requireAdmin);

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

router.get('/',
  validate(z.object({
    status:     z.enum(['active', 'pending', 'closed', 'rejected']).optional(),
    dateFrom:   dateStr.optional(),
    dateTo:     dateStr.optional(),
    memberCode: z.coerce.number().int().positive().optional(),
    limit:      z.coerce.number().int().min(1).max(500).optional(),
    offset:     z.coerce.number().int().min(0).optional(),
  }), 'query'),
  asyncHandler(async (req, res) => res.json(await DonationsService.list(req.query))),
);

export default router;
