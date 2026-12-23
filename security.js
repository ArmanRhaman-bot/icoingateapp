import crypto from 'node:crypto';
const E = process.env;
const hits = new Map();
export const limit = (name, max) => (req,res,next) => {
  const k = name + req.ip, now = Date.now();
  const h = (hits.get(k) || []).filter(t => now - t < 60000);
  if (h.length >= max) return res.status(429).json({error:'Too many requests. Wait a minute.'});
  hits.set(k, [...h, now]); next();
};
export const sign = v => crypto.createHmac('sha256', E.SESSION_SECRET).update(v).digest('hex');
export const same = (a,b) => crypto.timingSafeEqual(Buffer.from(sign(String(a))), Buffer.from(sign(String(b))));
export const auth = (req,res,next) => {
  const [exp, mac] = (/(?:^|; )s=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '').split('.');
  if (exp > Date.now() && mac && same(mac, sign(exp))) return next();
  res.status(401).json({error:'Sign in required'});
};
