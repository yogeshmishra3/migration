import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { AuthController } from './auth.controller.js';

const router = Router();

// 10 attempts / 15 min / IP — protects against brute force on /login. The
// original ASP system had no rate limiting at all.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Too many attempts, try later' } },
});

const loginSchema = z.object({
  username: z.string().min(1).max(50),
  password: z.string().min(1).max(200),
});

router.post('/login',
  loginLimiter,
  validate(loginSchema),
  asyncHandler(AuthController.login),
);

router.post('/logout', asyncHandler(AuthController.logout));
router.get('/me', requireAdmin, asyncHandler(AuthController.me));

export default router;
