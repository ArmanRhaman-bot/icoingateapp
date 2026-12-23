import { Router } from 'express';
import { limit, auth } from './security.js';
import { call } from './api.js';
import { chains } from './chains.js';

const router = Router();

router.get('/address', auth, limit('address', 60), (req, res) => {
  const chain = String(req.query.chain || '').toUpperCase();
  const customerId = String(req.query.customerId || '');

  if (!chains.includes(chain) || !/^[\w-]{1,64}$/.test(customerId)) {
    return res.status(400).json({ error: 'Choose a network and enter a valid customer ID.' });
  }

  return call(res, `/v1/deposit-address?chain=${encodeURIComponent(chain)}&customerId=${encodeURIComponent(customerId)}`);
});

export default router;