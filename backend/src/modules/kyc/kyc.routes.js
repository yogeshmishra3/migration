import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { KycService } from './kyc.service.js';

const router = Router();
router.use(requireAdmin);

const listSchema = z.object({
  type:   z.enum(['photo', 'adhar', 'pan', 'bank', 'other']).optional(),
  limit:  z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const idParam = z.object({ srno: z.coerce.number().int().positive() });
const remarkBody = z.object({ remark: z.string().max(200).optional() });

router.get('/',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => res.json(await KycService.listPending(req.query))),
);

router.post('/:srno/approve',
  validate(idParam, 'params'), validate(remarkBody),
  auditLog({ action: 'kyc.approve', target: 'kyc' }),
  asyncHandler(async (req, res) => res.json(await KycService.approve(req.params.srno, req.body.remark ?? null))),
);

router.post('/:srno/reject',
  validate(idParam, 'params'), validate(remarkBody),
  auditLog({ action: 'kyc.reject', target: 'kyc' }),
  asyncHandler(async (req, res) => res.json(await KycService.reject(req.params.srno, req.body.remark ?? null))),
);

export default router;
