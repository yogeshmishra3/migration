import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { FundRequestsService } from './fund-requests.service.js';

const router = Router();
router.use(requireAdmin);

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

router.get('/',
  validate(z.object({
    status:   z.enum(['pending', 'confirmed', 'rejected']).optional(),
    currency: z.string().max(20).optional(),
    dateFrom: dateStr.optional(),
    dateTo:   dateStr.optional(),
    q:        z.string().max(100).optional(),
    limit:    z.coerce.number().int().min(1).max(200).optional(),
    offset:   z.coerce.number().int().min(0).optional(),
  }), 'query'),
  asyncHandler(async (req, res) => res.json(await FundRequestsService.list(req.query))),
);

const idParam = z.object({ srno: z.coerce.number().int().positive() });
const remarkBody = z.object({ remark: z.string().max(200).optional() });

router.post('/:srno/confirm',
  validate(idParam, 'params'), validate(remarkBody),
  auditLog({ action: 'fund-request.confirm', target: 'fundrequest' }),
  asyncHandler(async (req, res) => res.json(await FundRequestsService.confirm(req.params.srno, req.body.remark ?? null))),
);

router.post('/:srno/reject',
  validate(idParam, 'params'), validate(remarkBody),
  auditLog({ action: 'fund-request.reject', target: 'fundrequest' }),
  asyncHandler(async (req, res) => res.json(await FundRequestsService.reject(req.params.srno, req.body.remark ?? null))),
);

export default router;
