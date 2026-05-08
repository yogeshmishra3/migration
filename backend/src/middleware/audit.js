// Records admin mutations against financial / member-state endpoints. Writes
// to the structured request log via pino (req.log) — easy to ship to any
// SIEM later. We deliberately do NOT touch the existing schema for audit
// records to honour the "don't redesign DB unnecessarily" constraint.

const SECRET_KEYS = /password|pwd|token|secret|otp|pin/i;

function redact(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const out = Array.isArray(obj) ? [] : {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = SECRET_KEYS.test(k) ? '[redacted]' : v;
  }
  return out;
}

export function auditLog({ action, target }) {
  return (req, _res, next) => {
    req.log?.info({
      audit: true,
      action,
      target,
      actor: req.user?.username || 'unknown',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      params: req.params,
      body: redact(req.body),
    }, `audit:${action}`);
    next();
  };
}
