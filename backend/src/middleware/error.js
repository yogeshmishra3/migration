import { AppError } from '../utils/errors.js';
import { config } from '../config/index.js';

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: { code: 'not_found', message: 'Route not found' } });
}

export function errorHandler(err, req, res, _next) {
  // Known app errors map cleanly to HTTP responses
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details ?? undefined },
    });
  }

  // Mysql duplicate key etc — surface a sanitised hint without internal SQL
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: { code: 'duplicate', message: 'Duplicate value' } });
  }

  // Fallback — log full detail server-side, return opaque body to the client
  req.log?.error({ err }, 'Unhandled error');
  if (config.env !== 'production') {
    return res.status(500).json({
      error: { code: 'internal_error', message: err.message, stack: err.stack },
    });
  }
  res.status(500).json({ error: { code: 'internal_error', message: 'Internal server error' } });
}
