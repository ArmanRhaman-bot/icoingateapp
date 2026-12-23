const E = process.env;
const API = 'https://icoingatewallet.onrender.com/api';
export async function call(res, path, {method='GET', body, owner}={}) {
  const headers = {'x-api-key':E.ICG_API_KEY, 'x-secret-key':E.ICG_SECRET_KEY};
  if (body) headers['content-type'] = 'application/json';
  if (owner) headers['x-owner-secret'] = E.ICG_OWNER_SECRET;
  for (let tries = method === 'GET' ? 2 : 1; tries; tries--) {
    try {
      const r = await fetch(API + path, {method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000)});
      const data = await r.json();
      return res.status(r.status).json(data);
    } catch {
      if (tries === 1) res.status(502).json({error: method === 'GET' ? 'The wallet service did not respond. Try again.' : 'No confirmed response. Check the status before sending again.'});
    }
  }
}
