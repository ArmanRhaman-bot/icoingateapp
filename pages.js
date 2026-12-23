import { Router } from 'express';
import { fileURLToPath } from 'node:url';

const router = Router();
const file = name => fileURLToPath(new URL(`./${name}`, import.meta.url));

router.get(['/', '/home', '/wallet', '/deposit', '/withdraw', '/history', '/trade', '/profile'], (req, res) => {
  res.sendFile(file('index.html'));
});

router.get('/style.css', (req, res) => res.sendFile(file('style.css')));
router.get('/app.js', (req, res) => res.sendFile(file('app.js')));

export default router;