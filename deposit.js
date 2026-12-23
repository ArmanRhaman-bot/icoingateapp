import { Router } from 'express';
import { limit, sign, same, auth } from '../lib/security.js';
import { call } from '../lib/api.js';
import { chains } from '../lib/chains.js';
const E = process.env;
const router = Router();
router.get('/address', auth, limit('addr',60), (q,s) => {
  const {chain, customerId=''} = q.query;
  if (!chains.includes(chain) || !/^[\w-]{1,64}$/.test(customerId)) return s.status(400).json({error:'Choose a network and a valid customer ID'});
  call(s, `/v1/deposit-address?chain=${chain}&customerId=${customerId}`);
});
export default router;
