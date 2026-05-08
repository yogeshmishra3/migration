import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { WithdrawalsService } from './withdrawals.service.js';

const router = Router();
router.use(requireAdmin);

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

router.get('/',
  validate(z.object({
    status:   z.enum(['pending', 'accepted', 'rejected']).optional(),
    dateFrom: dateStr.optional(),
    dateTo:   dateStr.optional(),
    q:        z.string().max(100).optional(),
    limit:    z.coerce.number().int().min(1).max(200).optional(),
    offset:   z.coerce.number().int().min(0).optional(),
  }), 'query'),
  asyncHandler(async (req, res) => res.json(await WithdrawalsService.list(req.query))),
);

const idParam = z.object({ srno: z.coerce.number().int().positive() });

router.post('/:srno/accept',
  validate(idParam, 'params'),
  validate(z.object({
    paidAmount: z.number().nonnegative().optional(),
    remark:     z.string().max(200).optional(),
    transHash:  z.string().max(200).optional(),
  })),
  auditLog({ action: 'withdrawal.accept', target: 'request_amount' }),
  asyncHandler(async (req, res) =>
    res.json(await WithdrawalsService.accept(req.params.srno, req.body))),
);

router.post('/:srno/reject',
  validate(idParam, 'params'),
  validate(z.object({ remark: z.string().max(200).optional() })),
  auditLog({ action: 'withdrawal.reject', target: 'request_amount' }),
  asyncHandler(async (req, res) =>
    res.json(await WithdrawalsService.reject(req.params.srno, req.body.remark ?? null))),
);

export default router;
