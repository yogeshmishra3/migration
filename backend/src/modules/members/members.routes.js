import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { MembersService, auditMemberMutation } from './members.service.js';

const router = Router();
router.use(requireAdmin);

router.get('/',
  validate(z.object({
    q:      z.string().max(100).optional(),
    status: z.enum(['G', 'R', 'B', 'U']).optional(),
    limit:  z.coerce.number().int().min(1).max(200).optional(),
    offset: z.coerce.number().int().min(0).optional(),
  }), 'query'),
  asyncHandler(async (req, res) => {
    res.json(await MembersService.list(req.query));
  }),
);

router.get('/:membCode',
  validate(z.object({ membCode: z.coerce.number().int().positive() }), 'params'),
  asyncHandler(async (req, res) => {
    res.json(await MembersService.getById(req.params.membCode));
  }),
);

router.post('/:membCode/block',
  validate(z.object({ membCode: z.coerce.number().int().positive() }), 'params'),
  validate(z.object({
    blocked: z.boolean(),
    remark:  z.string().max(200).optional(),
  })),
  auditMemberMutation('member.block'),
  asyncHandler(async (req, res) => {
    res.json(await MembersService.setBlockStatus(
      req.params.membCode, req.body.blocked, req.body.remark ?? null,
    ));
  }),
);

export default router;
