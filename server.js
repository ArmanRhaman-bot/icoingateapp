
import express from 'express';
import pages from './pages.js';
import authRoutes from './auth.js';
import wallet from './wallet.js';
import deposit from './deposit.js';
import withdraw from './withdraw.js';

const E = process.env;

if (!E.APP_PASSWORD || !E.SESSION_SECRET) {
  throw new Error('Set APP_PASSWORD and SESSION_SECRET');
}

const app = express();

app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https:; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  });
  next();
});

app.use(express.json({ limit: '10kb' }));

app.use('/app', (req, res, next) => {
  if (req.method === 'GET' || req.get('x-icg') === '1') {
    return next();
  }
  res.sendStatus(403);
});

app.use(pages);

app.use('/app', authRoutes, wallet, deposit, withdraw);

app.use((req, res) => res.status(404).send('Not found'));

app.listen(E.PORT || 3000, () => {
  console.log('iCoinGate Wallet running');
});
