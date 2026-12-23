
import { Router } from 'express';
import { auth } from './security.js';
import { call } from './api.js';

const router = Router();

router.get('/balance', auth, (req, res) =>
  call(res, '/v1/balance')
);

router.get('/deposits', auth, (req, res) =>
  call(res, '/v1/deposits?limit=20')
);

router.get('/withdraw-info', auth, (req, res) =>
  call(res, '/v1/withdraw-info')
);

router.get('/status/:key', auth, (req, res) =>
  call(res, '/v1/withdraw/' + encodeURIComponent(req.params.key))
);

export default router;
