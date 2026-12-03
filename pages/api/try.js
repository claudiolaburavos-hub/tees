import { guest, ip, fail, only, sameOrigin } from '../../lib/http';
import { start } from '../../lib/tries';

const COPY = {
  no_tries: 'You\'ve used all your tries. You can still order any design you\'ve made.',
  ip_limit: 'Lots of designs have been drawn from this connection today. Try again tomorrow.',
  busy: 'We\'re very busy right now. Try again in a little while.'
};
/* Starts a try (one Draw = 3 drawings). Returns a short-lived id that /api/draw needs. */
export default async function handler(req, res) {
  if (!only(req, res, 'POST')) return;
  if (!sameOrigin(req)) return fail(res, 403, 'origin', 'Not allowed');
  const g = guest(req, res);
  const r = await start(g, ip(req));
  if (r.error) return res.status(429).json({ code: r.error, message: COPY[r.error], ...r.status });
  res.json({ tryId: r.tryId, ...r.status });
}
