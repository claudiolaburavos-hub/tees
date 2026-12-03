import { kv } from '../../lib/store';
import { get } from '../../lib/orders';
import { fail } from '../../lib/http';

/* What the confirmation page shows, looked up by the Stripe session id in the return link. No card or full address details. */
export default async function handler(req, res) {
  const sid = String(req.query.session || '');
  const id = /^cs_[A-Za-z0-9_]+$/.test(sid) && (await kv.get('s:' + sid));
  const o = id && (await get(id));
  if (!o) return fail(res, 404, 'not_found', 'Order not found');
  res.setHeader('Cache-Control', 'no-store');
  res.json({ number: o.number, status: o.status, paid: o.status !== 'pending', email: o.email || null,
    to: o.ship ? o.ship.name : null, postcode: o.ship ? o.ship.postcode : null, total: o.total,
    items: o.items.map((it) => ({ product: it.product, colour: it.colour, size: it.size, placement: it.placement, qty: it.qty, cap: it.cap })) });
}
