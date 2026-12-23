import crypto from 'node:crypto';

const E = process.env;
const hits = new Map();

export const limit = (name, max) => (req, res, next) => {
  const key = `${name}:${req.ip}`;
  const now = Date.now();
  const recent = (hits.get(key) || []).filter(time => now - time < 60000);

  if (recent.length >= max) {
    return res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
  }

  recent.push(now);
  hits.set(key, recent);
  next();
};

export const sign = value =>
  crypto.createHmac('sha256', E.SESSION_SECRET).update(String(value)).digest('hex');

export const same = (a, b) => {
  const left = Buffer.from(sign(String(a ?? '')));
  const right = Buffer.from(sign(String(b ?? '')));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

export const auth = (req, res, next) => {
  const cookie = req.headers.cookie || '';
  const match = /(?:^|; )s=([^;]+)/.exec(cookie);
  const token = match ? decodeURIComponent(match[1]) : '';
  const [expires, mac] = token.split('.');

  if (expires && Number(expires) > Date.now() && mac && same(mac, sign(expires))) {
    return next();
  }

  return res.status(401).json({ error: 'Sign in required' });
};