import { kv, delFile } from '../../../lib/store';
import { get, save } from '../../../lib/orders';
import { retention } from '../../../lib/config';

const DAY = 86400000;
/* Daily (vercel.json). Deletes photos nobody ordered after 7 days, and an order's photo, design and print files 30 days after it was sent. */
export default async function handler(req, res) {
  if (process.env.CRON_SECRET && req.headers.authorization !== 'Bearer ' + process.env.CRON_SECRET) return res.status(401).end();
  let photos = 0, orders = 0;
  for (const id of await kv.smembers('photos:all')) {
    const p = await kv.get('p:' + id);
    if (!p) { await kv.srem('photos:all', id); continue; }
    if (await kv.get('p:' + id + ':ordered')) continue;
    if (Date.now() - p.at > retention.unorderedPhotoDays * DAY) { await delFile(p.key); await kv.del('p:' + id); await kv.srem('photos:all', id); photos++; }
  }
  for (const id of await kv.smembers('orders:done')) {
    const o = await get(id);
    if (!o) { await kv.srem('orders:done', id); continue; }
    if (o.sentAt && Date.now() - Date.parse(o.sentAt) > retention.afterOrderDays * DAY) {
      for (const it of o.items) {
        for (const k of ['designKey', 'photoKey', 'printKey']) if (it[k]) { await delFile(it[k]); it[k] = null; }
        if (it.photoId) { await kv.del('p:' + it.photoId); await kv.del('p:' + it.photoId + ':ordered'); await kv.srem('photos:all', it.photoId); }
        it.designUrl = null; it.printUrl = null;
      }
      o.filesDeletedAt = new Date().toISOString(); await save(o); await kv.srem('orders:done', id); orders++;
    }
  }
  /* Abandoned checkouts (never paid): their saved designs go after 7 days too */
  for (const id of await kv.smembers('orders:pending')) {
    const o = await get(id);
    if (!o || o.status !== 'pending') { await kv.srem('orders:pending', id); continue; }
    if (Date.now() - Date.parse(o.createdAt) > retention.unorderedPhotoDays * DAY) {
      for (const it of o.items) if (it.designKey) await delFile(it.designKey);
      await kv.del('o:' + id); await kv.srem('orders:pending', id); orders++;
    }
  }
  res.json({ photos, orders });
}
