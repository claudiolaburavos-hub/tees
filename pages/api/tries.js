import { guest, fail, sameOrigin } from '../../lib/http';
import { status, unlock } from '../../lib/tries';

/* GET: how many tries this visitor has left. POST { email }: unlock the extra tries. */
export default async function handler(req, res) {
  const g = guest(req, res);
  if (req.method === 'GET') return res.json(await status(g));
  if (req.method !== 'POST' || !sameOrigin(req)) return fail(res, 405, 'method', 'Use GET or POST');
  const email = String((req.body && req.body.email) || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return fail(res, 400, 'invalid', 'Enter an email address like name@example.com');
  const r = await unlock(g, email);
  if (r.error) return fail(res, 409, 'used', 'This email has already unlocked extra tries.');
  res.json(r.status);
}
