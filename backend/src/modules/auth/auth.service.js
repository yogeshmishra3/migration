import { pool, queryOne } from '../../db/pool.js';
import { comparePassword, hashPassword, isBcryptHash } from '../../utils/password.js';
import { signAdminToken } from '../../middleware/auth.js';
import { UnauthorizedError } from '../../utils/errors.js';

export const AuthService = {
  async login({ username, password }) {
    // Original ASP query: SELECT * FROM adminpwd, then compare in code.
    // We push the WHERE down to MySQL via a parameterised query.
    const row = await queryOne(
      'SELECT `srno`, `user_id`, `pwd`, `type` FROM `adminpwd` WHERE `user_id` = ? LIMIT 1',
      [username],
    );
    if (!row) throw new UnauthorizedError('Invalid credentials');

    const ok = await comparePassword(password, row.pwd);
    if (!ok) throw new UnauthorizedError('Invalid credentials');

    // Upgrade plaintext to bcrypt on first successful login. Fail-soft: live
    // GoDaddy DB has pwd VARCHAR(50) which truncates the 60-char bcrypt hash;
    // we don't ALTER schema during demo, so swallow that error and keep going.
    if (!isBcryptHash(row.pwd)) {
      try {
        const newHash = await hashPassword(password);
        await pool.execute('UPDATE `adminpwd` SET `pwd` = ? WHERE `srno` = ?', [newHash, row.srno]);
      } catch (e) {
        // log + continue — auth has already succeeded against the legacy plaintext
        console.warn('[auth] bcrypt upgrade skipped:', e.message);
      }
    }

    const token = signAdminToken({
      sub: row.srno,
      username: row.user_id,
      role: 'admin',
      type: row.type || null,
    });

    return {
      token,
      user: { id: row.srno, username: row.user_id, type: row.type || null },
    };
  },
};
