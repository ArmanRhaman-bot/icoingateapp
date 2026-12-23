
import crypto from 'node:crypto';

const E = process.env;
const hits = new Map();

export const limit = (name, max) => (req, res, next) => {
  const k = name + req.ip;
  const now = Date.now();

  const h = (hits.get(k) || [])
    .filter(t => now - t < 60000);

  if (h.length >= max) {
    return res.status(429).json({
      error: 'Too many requests. Wait a minute.'
    });
  }

  hits.set(k, [...h, now]);
  next();
};

export const sign = v =>
  crypto.createHmac('sha256', E.SESSION_SECRET)
    .update(v)
    .digest('hex');

export const same = (a, b) => {
  const x = sign(String(a ?? ''));
  const y = sign(String(b ?? ''));

  return crypto.timingSafeEqual(
    Buffer.from(x),
    Buffer.from(y)
  );
};

export const auth = (req, res, next) => {
  const cookie = /(?:^|; )s=([^;]+)/.exec(
    req.headers.cookie || ''
  )?.[1] || '';

  const [exp, mac] = cookie.split('.');

  if (
    /^\d+$/.test(exp || '') &&
    Number(exp) > Date.now() &&
    mac &&
    same(mac, sign(exp))
  ) {
    return next();
  }

  res.status(401).json({
    error: 'Sign in required'
  });
};
