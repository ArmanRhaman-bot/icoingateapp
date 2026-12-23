
import { Router } from 'express';
import { limit, same, auth } from './security.js';
import { call } from './api.js';
import { chains } from './chains.js';

const E = process.env;
const router = Router();

router.post('/withdraw', auth, limit('wd', 5), (req, res) => {
  if (E.WITHDRAW_ENABLED !== 'true') {
    return res.status(503).json({
      error: 'Withdrawals are turned off on this server'
    });
  }

  const {
    password,
    chain,
    token,
    toAddress,
    amount,
    idempotencyKey
  } = req.body;

  const pattern =
    chain === 'TRC20'
      ? /^T[1-9A-HJ-NP-Za-km-z]{33}$/
      : chain === 'SOLANA'
      ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
      : ['BEP20', 'ERC20'].includes(chain)
      ? /^0x[a-fA-F0-9]{40}$/
      : /^\S{10,128}$/;

  if (
    !same(password, E.APP_PASSWORD) ||
    !chains.includes(chain) ||
    !pattern.test(toAddress || '') ||
    !/^\d+(\.\d{1,18})?$/.test(String(amount || '')) ||
    !(Number(amount) > 0) ||
    !/^[A-Z]{2,10}$/.test(token || '') ||
    !/^[\w-]{36}$/.test(idempotencyKey || '')
  ) {
    return res.status(400).json({
      error: 'Check the network, coin, address and amount'
    });
  }

  return call(res, '/v1/withdraw', {
    method: 'POST',
    owner: true,
    body: {
      chain,
      token,
      toAddress,
      amount,
      idempotencyKey
    }
  });
});

export default router;
