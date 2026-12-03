import { guest, fail, only, sameOrigin } from '../../lib/http';
import { kv, putFile } from '../../lib/store';
import { checkJson } from '../../lib/ai';
import { PHOTO_CHECK } from '../../lib/prompts';
import crypto from 'crypto';

export const config = { api: { bodyParser: false } };
const MAX = 4 * 1024 * 1024;

/* Upload of the customer's photo (JPEG, up to 3000px on the long side), for "As is" prints.
   Checked for hate symbols and explicit content; blocked photos are not kept. Unordered photos are deleted after 7 days. */
export default async function handler(req, res) {
  if (!only(req, res, 'POST')) return;
  if (!sameOrigin(req)) return fail(res, 403, 'origin', 'Not allowed');
  if (!/^image\/jpeg$/.test(req.headers['content-type'] || '')) return fail(res, 415, 'type', 'Send a JPEG');
  const g = guest(req, res);
  const n = await kv.incr('up:' + g + ':' + new Date().toISOString().slice(0, 10), 60 * 60 * 26);
  if (n > 40) return fail(res, 429, 'rate_limited', 'That\'s a lot of photos for one day. Try again tomorrow.');
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > MAX) return fail(res, 413, 'too_large', 'Photo too large'); chunks.push(c); }
  const buf = Buffer.concat(chunks);
  if (buf[0] !== 0xFF || buf[1] !== 0xD8) return fail(res, 415, 'type', 'Not a JPEG');
  const r = await checkJson(PHOTO_CHECK, { type: 'image/jpeg', data: buf.toString('base64') });
  const blocked = r && r.hate === true ? 'hate' : r && r.explicit === true ? 'nsfw' : null;
  if (blocked) return res.json({ blocked });
  const f = await putFile('photos', buf, 'image/jpeg');
  const id = crypto.randomBytes(12).toString('base64url');
  await kv.set('p:' + id, { key: f.key, g, at: Date.now() }, 60 * 60 * 24 * 40);
  await kv.sadd('photos:all', id);
  res.json({ id, blocked: null, checked: !!r });
}
