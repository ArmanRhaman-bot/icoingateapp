import express from 'express';
import pages from './pages.js';
import authRoutes from './auth.js';
import walletRoutes from './wallet.js';
import depositRoutes from './deposit.js';
import withdrawRoutes from './withdraw.js';

const E = process.env;

if (!E.APP_PASSWORD || !E.SESSION_SECRET || !E.ICG_API_KEY || !E.ICG_SECRET_KEY) {
  throw new Error('Missing required environment variables: APP_PASSWORD, SESSION_SECRET, ICG_API_KEY, ICG_SECRET_KEY');
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY'
  });
  next();
});

app.use(express.json({ limit: '20kb' }));

// Browser API requests must carry the app marker for non-GET requests.
app.use('/app', (req, res, next) => {
  if (req.method === 'GET' || req.get('x-icg') === '1') return next();
  return res.status(403).json({ error: 'Forbidden request' });
});

app.use(pages);
app.use('/app', authRoutes, walletRoutes, depositRoutes, withdrawRoutes);

app.use((req, res) => res.status(404).send('Not found'));

const port = Number(E.PORT) || 3000;
app.listen(port, () => console.log(`iCoinGate Wallet running on port ${port}`));