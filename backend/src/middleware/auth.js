import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export function signAdminToken(payload) {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
    audience: 'admin',
    issuer: 'reallife-backend',
  });
}

export function requireAdmin(req, _res, next) {
  const auth = req.headers.authorization || '';
  const fromHeader = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const fromCookie = req.cookies?.token || null;
  const token = fromHeader || fromCookie;
  if (!token) return next(new UnauthorizedError('Missing token'));

  try {
    const decoded = jwt.verify(token, config.jwt.secret, {
      audience: 'admin',
      issuer: 'reallife-backend',
    });
    if (decoded.role !== 'admin') return next(new ForbiddenError('Admin role required'));
    req.user = decoded;
    next();
  } catch (err) {
    next(new UnauthorizedError('Invalid or expired token'));
  }
}
