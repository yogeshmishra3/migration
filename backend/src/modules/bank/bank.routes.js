import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { BankService } from './bank.service.js';

const router = Router();
router.use(requireAdmin);

const bankBody = z.object({
  ac_name:       z.string().max(100).optional(),
  ac_no:         z.string().max(100).optional(),
  bk_name:       z.string().max(100).optional(),
  bk_branch:     z.string().max(100).optional(),
  bk_ifsc:       z.string().max(15).optional(),
  debit_card_no: z.string().max(25).optional(),
  btc_ac:        z.string().max(100).optional(),
  eth_ac:        z.string().max(100).optional(),
  trx_ac:        z.string().max(100).optional(),
  ac_type:       z.string().max(20).optional(),
  FLAG:          z.string().max(2).optional(),
}).strict();

router.get('/by-member/:membCode',
  validate(z.object({ membCode: z.coerce.number().int().positive() }), 'params'),
  asyncHandler(async (req, res) => res.json(await BankService.listForMember(req.params.membCode))),
);

router.get('/:srno',
  validate(z.object({ srno: z.coerce.number().int().positive() }), 'params'),
  asyncHandler(async (req, res) => res.json(await BankService.getOne(req.params.srno))),
);

router.post('/by-member/:membCode',
  validate(z.object({ membCode: z.coerce.number().int().positive() }), 'params'),
  validate(bankBody),
  auditLog({ action: 'bank.create', target: 'bankdtl' }),
  asyncHandler(async (req, res) => res.json(await BankService.create(req.params.membCode, req.body))),
);

router.put('/:srno',
  validate(z.object({ srno: z.coerce.number().int().positive() }), 'params'),
  validate(bankBody),
  auditLog({ action: 'bank.update', target: 'bankdtl' }),
  asyncHandler(async (req, res) => res.json(await BankService.update(req.params.srno, req.body))),
);

router.delete('/:srno',
  validate(z.object({ srno: z.coerce.number().int().positive() }), 'params'),
  auditLog({ action: 'bank.delete', target: 'bankdtl' }),
  asyncHandler(async (req, res) => res.json(await BankService.remove(req.params.srno))),
);

export default router;
