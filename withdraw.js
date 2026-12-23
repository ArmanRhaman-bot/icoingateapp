import { Router } from 'express';
import { limit, same, auth } from './security.js';
import { call } from './api.js';
import { chains } from './chains.js';

const E = process.env;
const router = Router();

router.post('/withdraw', auth, limit('withdraw', 5), (req, res) => {
  if (E.WITHDRAW_ENABLED !== 'true') {
    return res.status(503).json({ error: 'Withdrawals are disabled. Enable only after verifying the API payload and testing.' });
  }

  const {
    password,
    chain,
    token,
    toAddress,
    amount,
    idempotencyKey
  } = req.body || {};

  if (!same(password, E.APP_PASSWORD)) {
    return res.status(403).json({ error: 'Wrong password' });
  }

  const network = String(chain || '').toUpperCase();
  const coin = String(token || '').trim().toUpperCase();
  const address = String(toAddress || '').trim();
  const value = String(amount || '').trim();

  const addressPattern =
    network === 'TRC20' ? /^T[1-9A-HJ-NP-Za-km-z]{33}$/ :
    network === 'SOLANA' ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ :
    ['BEP20', 'ERC20'].includes(network) ? /^0x[a-fA-F0-9]{40}$/ :
    /^\S{10,128}$/;

  if (
    !chains.includes(network) ||
    !addressPattern.test(address) ||
    !/^\d+(\.\d{1,18})?$/.test(value) ||
    !(Number(value) > 0) ||
    !/^[A-Z0-9]{2,12}$/.test(coin) ||
    !/^[\w-]{16,64}$/.test(String(idempotencyKey || ''))
  ) {
    return res.status(400).json({ error: 'Check the network, coin, destination address, amount and reference key.' });
  }

  // Confirm these exact field names with the wallet API documentation before enabling withdrawals.
  return call(res, '/v1/withdraw', {
    method: 'POST',
    owner: true,
    body: {
      chain: network,
      token: coin,
      toAddress: address,
      amount: value,
      idempotencyKey: String(idempotencyKey)
    }
  });
});

export default router;