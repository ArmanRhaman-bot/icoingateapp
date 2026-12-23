import { Router } from 'express';
import { limit, sign, same } from './security.js';

const E = process.env;
const router = Router();

router.post('/login', limit('login', 5), (req, res) => {
  const password = req.body?.password;

  if (!same(password, E.APP_PASSWORD)) {
    return res.status(401).json({ error: 'Wrong password' });
  }

  const expires = String(Date.now() + 60 * 60 * 1000);
  const token = `${expires}.${sign(expires)}`;

  res.cookie('s', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: E.NODE_ENV === 'production',
    maxAge: 60 * 60 * 1000,
    path: '/'
  });

  return res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  res.clearCookie('s', { httpOnly: true, sameSite: 'strict', secure: E.NODE_ENV === 'production', path: '/' });
  return res.json({ ok: true });
});

export default router;