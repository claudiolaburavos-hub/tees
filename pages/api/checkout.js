import { guest, fail, only, sameOrigin } from '../../lib/http';
import { PRODUCTS, MAX_QTY, CAP_MAX, baseUrl, mock } from '../../lib/config';
import { kv, putFile, urlFor } from '../../lib/store';
import { captionIsHate, needsReview, hasHateWord } from '../../lib/moderation';
import { sanitizeSvg } from '../../lib/print';
import { newNumber, save, onPaid } from '../../lib/orders';
import stripe from '../../lib/stripe';
import crypto from 'crypto';

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };
const FONTS = ['marker', 'bold', 'type', 'script'];

/* Body: { items: [{ product, colour, placement, size, qty, cap?: { text, font, pos }, svg? | photoId?, desc }] }
   Prices come from lib/config.js, never from the page. Replies { url } to send the customer to Stripe Checkout. */
export default async function handler(req, res) {
  if (!only(req, res, 'POST')) return;
  if (!sameOrigin(req)) return fail(res, 403, 'origin', 'Not allowed');
  const g = guest(req, res);
  const raw = Array.isArray(req.body && req.body.items) ? req.body.items : [];
  if (!raw.length || raw.length > 20) return fail(res, 400, 'empty', 'Your bag is empty.');

  const items = [];
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i] || {}, pr = PRODUCTS[r.product];
    const bad = (m) => fail(res, 400, 'bad_item', 'Item ' + (i + 1) + ': ' + m);
    if (!pr) return bad('unknown product');
    if (!pr.colours[r.colour]) return bad('colour not available');
    const placement = pr.chest && r.placement === 'chest' ? 'chest' : 'front';
    if (pr.sizes && pr.sizes.indexOf(r.size) < 0) return bad('choose a size');
    const qty = Math.max(1, Math.min(MAX_QTY, parseInt(r.qty, 10) || 1));
    let cap = null;
    if (r.cap && String(r.cap.text || '').trim()) {
      cap = { text: String(r.cap.text).trim().slice(0, CAP_MAX), font: FONTS.indexOf(r.cap.font) > -1 ? r.cap.font : 'marker', pos: r.cap.pos === 'above' ? 'above' : 'below' };
      if (await captionIsHate(cap.text)) return res.status(422).json({ code: 'caption_hate', item: i, message: 'We can\'t print the words on item ' + (i + 1) + '.' });
    }
    const desc = String(r.desc || '').slice(0, 400);
    if (hasHateWord(desc)) return res.status(422).json({ code: 'refused', item: i, message: 'We can\'t print item ' + (i + 1) + '.' });
    const it = { product: r.product, colour: r.colour, placement, size: pr.sizes ? r.size : null, qty, cap, desc, unit: pr.price, review: needsReview(desc + ' ' + (cap ? cap.text : '')) };
    if (r.photoId) {
      const p = await kv.get('p:' + String(r.photoId));
      if (!p || p.g !== g) return res.status(410).json({ code: 'photo_gone', item: i, message: 'The photo for item ' + (i + 1) + ' has expired. Remove it and upload the photo again.' });
      it.photoId = String(r.photoId); it.photoKey = p.key; it.designUrl = urlFor(p.key);
    } else {
      let svg; try { svg = sanitizeSvg(r.svg); } catch (e) { return bad('design missing'); }
      if (svg.length > 400000) return bad('design too large');
      const f = await putFile('designs', Buffer.from(svg), 'image/svg+xml'); it.designKey = f.key; it.designUrl = f.url;
    }
    items.push(it);
  }

  const id = crypto.randomBytes(12).toString('base64url');
  const order = { id, number: newNumber(), g, status: 'pending', items, total: items.reduce((s, it) => s + it.unit * it.qty, 0), createdAt: new Date().toISOString() };
  await save(order); await kv.sadd('orders:pending', id);

  if (mock.stripe) {   // local testing: pretend the payment went through
    const sid = 'cs_mock_' + id;
    order.sessionId = sid; await save(order); await kv.set('s:' + sid, id, 60 * 60 * 24 * 120);
    await onPaid(id, { email: 'test@example.com', phone: null, ship: { name: 'Test Person', line1: '1 Test Street', line2: '', city: 'London', postcode: 'SW1A 1AA' }, note: '' });
    return res.json({ url: baseUrl() + '/?paid=' + sid + '#/confirmed' });
  }

  const session = await stripe().checkout.sessions.create({
    mode: 'payment', currency: 'gbp', client_reference_id: id, metadata: { orderId: id, number: order.number },
    line_items: items.map((it) => ({ quantity: it.qty, price_data: { currency: 'gbp', unit_amount: it.unit, product_data: { name: PRODUCTS[it.product].name + ', ' + it.colour + (it.size ? ', ' + it.size : '') + (it.cap ? ', "' + it.cap.text + '"' : ''), description: 'Your design, printed in the UK. UK delivery included.' } } })),
    shipping_address_collection: { allowed_countries: ['GB'] },
    phone_number_collection: { enabled: true },
    custom_fields: [{ key: 'giftnote', label: { type: 'custom', custom: 'Gift note on the delivery slip (optional)' }, type: 'text', optional: true, text: { maximum_length: 200 } }],
    custom_text: { submit: { message: 'We print it once you pay. Printed for you, so we can\'t take returns for a change of mind, but we\'ll reprint or refund anything faulty or misprinted.' } },
    success_url: baseUrl() + '/?paid={CHECKOUT_SESSION_ID}#/confirmed',
    cancel_url: baseUrl() + '/#/basket',
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60
  });
  order.sessionId = session.id; await save(order); await kv.set('s:' + session.id, id, 60 * 60 * 24 * 120);
  res.json({ url: session.url });
}
