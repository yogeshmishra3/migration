import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { ProductsService } from './products.service.js';

const router = Router();
router.use(requireAdmin);

const productBody = z.object({
  product:    z.string().max(50).optional(),
  prod_cost:  z.coerce.number().nonnegative().optional(),
  bv:         z.coerce.number().nonnegative().optional(),
  active:     z.enum(['Y', 'N']).optional(),
  TYPEX:      z.string().max(2).optional(),
  COMMPER:    z.coerce.number().nonnegative().optional(),
});

router.get('/',
  validate(z.object({ activeOnly: z.enum(['true', 'false']).optional().transform(v => v === 'true') }), 'query'),
  asyncHandler(async (req, res) => res.json(await ProductsService.list(req.query))),
);

router.get('/:prodCode',
  validate(z.object({ prodCode: z.string().min(1).max(50) }), 'params'),
  asyncHandler(async (req, res) => res.json(await ProductsService.getOne(req.params.prodCode))),
);

router.post('/',
  validate(productBody.extend({ prod_code: z.string().min(1).max(50) })),
  auditLog({ action: 'product.create', target: 'Product' }),
  asyncHandler(async (req, res) => res.status(201).json(await ProductsService.create(req.body))),
);

router.put('/:prodCode',
  validate(z.object({ prodCode: z.string().min(1).max(50) }), 'params'),
  validate(productBody),
  auditLog({ action: 'product.update', target: 'Product' }),
  asyncHandler(async (req, res) => res.json(await ProductsService.update(req.params.prodCode, req.body))),
);

router.delete('/:prodCode',
  validate(z.object({ prodCode: z.string().min(1).max(50) }), 'params'),
  auditLog({ action: 'product.delete', target: 'Product' }),
  asyncHandler(async (req, res) => res.json(await ProductsService.remove(req.params.prodCode))),
);

export default router;
