import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { WalletsService } from './wallets.service.js';

const router = Router();
router.use(requireAdmin);

const wallet = z.enum(['fund', 'income', 'work']);
const txnBody = z.object({
  wallet,
  memberCode: z.coerce.number().int().positive(),
  amount:     z.coerce.number().positive(),
  remark:     z.string().max(200).optional(),
});

router.post('/credit',
  validate(txnBody),
  auditLog({ action: 'wallet.credit', target: 'BRTRANSACTION_*' }),
  asyncHandler(async (req, res) => res.json(await WalletsService.credit(req.body))),
);

router.post('/debit',
  validate(txnBody),
  auditLog({ action: 'wallet.debit', target: 'BRTRANSACTION_*' }),
  asyncHandler(async (req, res) => res.json(await WalletsService.debit(req.body))),
);

router.get('/balance/:memberCode',
  validate(z.object({ memberCode: z.coerce.number().int().positive() }), 'params'),
  asyncHandler(async (req, res) => res.json(await WalletsService.balance(req.params.memberCode))),
);

router.get('/ledger',
  validate(z.object({
    wallet,
    memberCode: z.coerce.number().int().positive(),
    limit:      z.coerce.number().int().min(1).max(500).optional(),
    offset:     z.coerce.number().int().min(0).optional(),
  }), 'query'),
  asyncHandler(async (req, res) => res.json(await WalletsService.ledger(req.query))),
);

export default router;
