/* Order lifecycle: pending (waiting for payment) -> paid -> review (held for a human look) -> sent (at Teemill) | error.
   Every step is safe to repeat: Stripe can send the same webhook twice. */
const crypto = require('crypto');
const { kv, putFile, getFile } = require('./store');
const { PRODUCTS, baseUrl } = require('./config');
const { renderPrint } = require('./print');
const { createItemProduct, placeOrder } = require('./teemill');
const { alertOwner } = require('./notify');
const { sign } = require('./http');

const KEEP = 60 * 60 * 24 * 120;   // order records: 120 days
const newNumber = () => 'HTBT-' + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
const get = (id) => kv.get('o:' + id);
const save = (o) => kv.set('o:' + o.id, o, KEEP);
const adminLink = (o) => baseUrl() + '/api/admin/approve?o=' + o.id + '&t=' + sign('approve:' + o.id);

function describe(o) {
  return o.items.map((it, i) => (i + 1) + '. ' + PRODUCTS[it.product].name + ', ' + it.colour + (it.size ? ', ' + it.size : '') + ', ' + it.placement + (it.cap ? ', words: "' + it.cap.text + '"' : '') + ' × ' + it.qty +
    (it.desc ? '\n   Made from: ' + it.desc : '') + '\n   Design: ' + it.designUrl).join('\n');
}

/* After payment: hold flagged orders, send the rest to print */
async function onPaid(id, payment) {
  const o = await get(id); if (!o) throw new Error('order not found ' + id);
  if (o.status !== 'pending') return o;   // already handled
  Object.assign(o, payment, { status: 'paid', paidAt: new Date().toISOString() });
  await kv.srem('orders:pending', o.id);
  for (const it of o.items) if (it.photoId) await kv.set('p:' + it.photoId + ':ordered', o.id, 60 * 60 * 24 * 150);   // keep the photo until the order's files are cleared
  if (o.items.some((it) => it.review)) {
    o.status = 'review'; await save(o); await kv.sadd('orders:review', o.id);
    await alertOwner('Check order ' + o.number + ' before printing', 'This order mentions a brand, character or famous person. Look at the designs, then approve or refund.\n\n' + describe(o) + '\n\nApprove and send to print: ' + adminLink(o));
    return o;
  }
  await save(o);
  return sendToPrint(o.id);
}

async function sendToPrint(id) {
  const lock = await kv.incr('lock:o:' + id, 300); if (lock > 1) return get(id);   // another run is on it
  const o = await get(id);
  try {
    if (!o || ['paid', 'review', 'error'].indexOf(o.status) < 0) return o;
    const lines = [];
    for (let i = 0; i < o.items.length; i++) {
      const it = o.items[i];
      if (!it.variantRef) {
        if (!it.printUrl) {
          const design = it.designKey ? { svg: (await getFile(it.designKey)).toString('utf8') } : { photo: { buf: await getFile(it.photoKey), type: 'image/jpeg' } };
          const png = renderPrint({ product: it.product, colour: it.colour, placement: it.placement, cap: it.cap, design });
          const f = await putFile('print', png, 'image/png'); it.printKey = f.key; it.printUrl = f.url; await save(o);
        }
        it.variantRef = await createItemProduct(it, it.printUrl, o.number + '-' + (i + 1)); await save(o);
      }
      lines.push({ variantRef: it.variantRef, qty: it.qty });
    }
    const t = await placeOrder({ number: o.number, email: o.email, phone: o.phone, ship: o.ship, note: o.note, lines });
    Object.assign(o, { status: 'sent', teemillId: t.id, shipping: t.shipping, sentAt: new Date().toISOString(), error: null });
    await save(o); await kv.srem('orders:review', o.id); await kv.sadd('orders:done', o.id);
    return o;
  } catch (e) {
    console.error('[orders] ' + id, e);
    if (o) { o.status = 'error'; o.error = String(e.message || e).slice(0, 500); await save(o); }
    await alertOwner('Order ' + (o ? o.number : id) + ' did not reach Teemill', 'The customer has paid. Error: ' + (e.message || e) + '\n\n' + (o ? describe(o) : '') + '\n\nTry again: ' + (o ? adminLink(o) : ''));
    return o;
  } finally { await kv.del('lock:o:' + id); }
}

module.exports = { newNumber, get, save, onPaid, sendToPrint, adminLink, describe };
