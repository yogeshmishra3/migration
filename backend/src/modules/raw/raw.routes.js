import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { RawService, TABLE_CONFIG } from './raw.service.js';

const router = Router();
router.use(requireAdmin);

router.get('/:table',
  validate(z.object({
    filter: z.string().optional(),
    limit:  z.coerce.number().int().min(1).max(500).optional(),
    offset: z.coerce.number().int().min(0).optional(),
  }), 'query'),
  asyncHandler(async (req, res) => {
    if (!TABLE_CONFIG[req.params.table]) return res.status(400).json({ error: { code: 'forbidden_table', message: 'Table not allowed' } });
    res.json(await RawService.list(req.params.table, req.query));
  }),
);

router.post('/news',
  validate(z.object({
    sub: z.string().min(1),
    heading: z.string().min(1),
    msg: z.string().min(1),
    type: z.string().optional(),
    status: z.string().optional(),
  })),
  asyncHandler(async (req, res) => {
    res.json(await RawService.createNews(req.body));
  }),
);

router.post('/productdelivery',
  validate(z.object({
    product_code: z.string(),
    product_name: z.string(),
    prod_cost: z.coerce.number(),
    prod_quntity: z.coerce.number(),
    deliverydate: z.string(),
    delivery_status: z.string().optional(),
    Memb_code: z.coerce.number().int(),
  })),
  asyncHandler(async (req, res) => {
    res.json(await RawService.createDelivery(req.body));
  }),
);

router.post('/admin-password',
  validate(z.object({ newPassword: z.string().min(8) })),
  asyncHandler(async (req, res) => {
    res.json(await RawService.changeAdminPassword({ srno: req.user.sub, newPassword: req.body.newPassword }));
  }),
);

export default router;
