import { config } from '../../config/index.js';
import { AuthService } from './auth.service.js';

export const AuthController = {
  async login(req, res) {
    const { token, user } = await AuthService.login(req.body);
    // Optional cookie for browser clients (HttpOnly so JS cannot read it).
    res.cookie('token', token, {
      httpOnly: true,
      secure: config.cookies.secure,
      sameSite: config.cookies.sameSite,
      maxAge: 8 * 60 * 60 * 1000,
    });
    res.json({ token, user });
  },

  async logout(_req, res) {
    res.clearCookie('token');
    res.json({ ok: true });
  },

  async me(req, res) {
    res.json({
      user: { id: req.user.sub, username: req.user.username, type: req.user.type },
    });
  },
};
