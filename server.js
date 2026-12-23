import express from 'express';
import pages from './routes/pages.js';
import auth_routes from './routes/auth.js';
import wallet from './routes/wallet.js';
import deposit from './routes/deposit.js';
import withdraw from './routes/withdraw.js';

const E = process.env;
if (!E.APP_PASSWORD || !E.SESSION_SECRET) throw new Error('Set APP_PASSWORD and SESSION_SECRET');
const app = express();
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set({'Content-Security-Policy': "default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'", 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer'});
  next();
});
app.use(express.json({limit:'10kb'}));
app.use('/app', (req,res,next) => req.method === 'GET' || req.get('x-icg') === '1' ? next() : res.sendStatus(403));
app.use(pages);
app.use('/app', auth_routes, wallet, deposit, withdraw);
app.listen(E.PORT || 3000);
