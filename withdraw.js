import { Router } from 'express';
import { limit, sign, same, auth } from '../lib/security.js';
import { call } from '../lib/api.js';
import { chains } from '../lib/chains.js';
const E = process.env;
const router = Router();
router.post('/withdraw', auth, limit('wd',5), (q,s) => {
  if (E.WITHDRAW_ENABLED !== 'true') return s.status(503).json({error:'Withdrawals are turned off on this server'});
  const {password, chain, token, toAddress, amount, idempotencyKey} = q.body;
  if (!same(password, E.APP_PASSWORD)) return s.status(403).json({error:'Wrong password'});
  const pattern = chain === 'TRC20' ? /^T[1-9A-HJ-NP-Za-km-z]{33}$/ : chain === 'SOLANA' ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ : ['BEP20','ERC20'].includes(chain) ? /^0x[a-fA-F0-9]{40}$/ : /^\S{10,128}$/;
  if (!chains.includes(chain) || !pattern.test(toAddress) || !/^\d+(\.\d{1,18})?$/.test(amount) || !(+amount > 0) || !/^[A-Z]{2,10}$/.test(token) || !/^[\w-]{36}$/.test(idempotencyKey))
    return s.status(400).json({error:'Check the network, coin, address and amount'});
  // VERIFY these field names against your backend before enabling
  call(s, '/v1/withdraw', {method:'POST', owner:true, body:{chain, token, toAddress, amount, idempotencyKey}});
});
export default router;
