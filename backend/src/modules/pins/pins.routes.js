import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { PinsService } from './pins.service.js';

const router = Router();
router.use(requireAdmin);

const pageQuery = {
  limit:  z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
};
const idParam = z.object({ srno: z.coerce.number().int().positive() });

router.get('/available',
  validate(z.object(pageQuery), 'query'),
  asyncHandler(async (req, res) => res.json(await PinsService.listAvailable(req.query))),
);

router.get('/issued',
  validate(z.object({
    ...pageQuery,
    memberCode: z.coerce.number().int().positive().optional(),
  }), 'query'),
  asyncHandler(async (req, res) => res.json(await PinsService.listIssued(req.query))),
);

router.get('/requests',
  validate(z.object({
    ...pageQuery,
    verified: z.enum(['pending', 'approved', 'rejected']).optional(),
  }), 'query'),
  asyncHandler(async (req, res) => res.json(await PinsService.listRequests(req.query))),
);

router.post('/requests/:srno/approve',
  validate(idParam, 'params'),
  auditLog({ action: 'pin.request.approve', target: 'PINDATA_REQ' }),
  asyncHandler(async (req, res) => res.json(await PinsService.approveRequest(req.params.srno))),
);

router.post('/requests/:srno/reject',
  validate(idParam, 'params'),
  auditLog({ action: 'pin.request.reject', target: 'PINDATA_REQ' }),
  asyncHandler(async (req, res) => res.json(await PinsService.rejectRequest(req.params.srno))),
);

router.delete('/:srno',
  validate(idParam, 'params'),
  auditLog({ action: 'pin.delete', target: 'PINDATA' }),
  asyncHandler(async (req, res) => res.json(await PinsService.remove(req.params.srno))),
);

export default router;
