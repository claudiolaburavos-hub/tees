import { fail, only, sameOrigin, ip, today } from '../../lib/http';
import { kv } from '../../lib/store';
import { captionIsHate } from '../../lib/moderation';
import { CAP_MAX } from '../../lib/config';

/* Is this caption hateful? The same check runs again at checkout, so this is only for a quick answer on the product page. */
export default async function handler(req, res) {
  if (!only(req, res, 'POST')) return;
  if (!sameOrigin(req)) return fail(res, 403, 'origin', 'Not allowed');
  if ((await kv.incr('cc:' + ip(req) + ':' + today(), 60 * 60 * 26)) > 300) return res.json({ hate: false, skipped: true });   // checked again at checkout
  const text = String((req.body && req.body.text) || '').slice(0, CAP_MAX);
  res.json({ hate: await captionIsHate(text) });
}
