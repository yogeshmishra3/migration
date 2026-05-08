import bcrypt from 'bcryptjs';

const ROUNDS = 12;

// Hash detection: bcrypt hashes start with $2a$ / $2b$ / $2y$ and are 60 chars.
// Anything else is treated as a legacy plaintext value (admin table inherits
// plaintext from the original ASP system) — comparePassword falls back to a
// timing-safe equality check and the caller is expected to upgrade the hash on
// successful login (see AuthService.login).
export const isBcryptHash = (s) =>
  typeof s === 'string' && s.length === 60 && /^\$2[aby]\$/.test(s);

export const hashPassword = (plain) => bcrypt.hash(plain, ROUNDS);

export async function comparePassword(plain, stored) {
  if (!stored) return false;
  if (isBcryptHash(stored)) return bcrypt.compare(plain, stored);
  // Legacy plaintext path. Constant-time compare to avoid leaking length.
  return constantTimeEqual(String(plain), String(stored));
}

function constantTimeEqual(a, b) {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}
