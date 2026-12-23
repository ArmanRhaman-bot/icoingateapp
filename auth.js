
import { Router } from 'express';
import { limit, sign, same } from './security.js';

const E = process.env;
const router = Router();

router.post('/login', limit('login', 5), (req, res) => {
  if (!same(req.body.password, E.APP_PASSWORD)) {
    return res.status(401).json({
      error: 'Wrong password'
    });
  }

  const exp = String(Date.now() + 3600000);

  res.cookie('s', `${exp}.${sign(exp)}`, {
    httpOnly: true,
    sameSite: 'strict',
    secure: E.NODE_ENV === 'production',
    maxAge: 3600000
  });

  res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  res.clearCookie('s').json({ ok: true });
});

export default router;
