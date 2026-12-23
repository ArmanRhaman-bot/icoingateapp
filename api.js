const E = process.env;
const API_BASE = 'https://icoingatewallet.onrender.com/api';

export async function call(res, path, { method = 'GET', body, owner = false } = {}) {
  const headers = {
    'x-api-key': E.ICG_API_KEY,
    'x-secret-key': E.ICG_SECRET_KEY,
    'accept': 'application/json'
  };

  if (body !== undefined) headers['content-type'] = 'application/json';
  if (owner) {
    if (!E.ICG_OWNER_SECRET) {
      return res.status(503).json({ error: 'Owner API is not configured on this server.' });
    }
    headers['x-owner-secret'] = E.ICG_OWNER_SECRET;
  }

  try {
    const response = await fetch(API_BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30000)
    });

    const raw = await response.text();
    let data;
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      data = { message: raw || 'Empty response from wallet service' };
    }

    return res.status(response.status).json(data);
  } catch (error) {
    console.error('Wallet API request failed:', error.message);
    return res.status(502).json({
      error: method === 'GET'
        ? 'The wallet service did not respond. Please try again.'
        : 'No confirmed response. Check the transaction status before retrying.'
    });
  }
}