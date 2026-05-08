import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { SettingsService } from './settings.service.js';

const router = Router();
router.use(requireAdmin);

const num = z.coerce.number();
const flag = z.enum(['Y', 'N']);

const updateSchema = z.object({
  roi: z.string().max(10).optional(),       // legacy stored as varchar
  BTC_FLAG: flag.optional(),
  WITH_FLAG: z.string().max(10).optional(),
  Capping: num.optional(),
  Referral_perc: num.optional(),
  Binary_perc: num.optional(),
  Quick_dep_bonus: num.optional(),
  Quick_dep_hours: num.optional(),
  Royalty1: num.optional(), Royalty2: num.optional(), Royalty3: num.optional(),
  Royalty4: num.optional(), Royalty5: num.optional(), Royalty6: num.optional(),
  COINRATE: num.optional(), sellcoinrate: num.optional(),
  TDSPAN: num.optional(), TDSWOPAN: num.optional(),
  ProcessingChrg: num.optional(),
}).strict();

router.get('/', asyncHandler(async (_req, res) => {
  res.json(await SettingsService.get());
}));

router.put('/',
  validate(updateSchema),
  auditLog({ action: 'settings.update', target: 'Setting' }),
  asyncHandler(async (req, res) => {
    res.json(await SettingsService.update(req.body));
  }),
);

export default router;
