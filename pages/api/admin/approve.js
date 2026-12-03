import { safeEq, sign } from '../../../lib/http';
import { get, sendToPrint, describe } from '../../../lib/orders';
import { PRODUCTS } from '../../../lib/config';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* The link in the owner's email. GET shows the order (safe for email link scanners); the button POSTs to send it to print. */
export default async function handler(req, res) {
  const id = String(req.query.o || ''), t = String(req.query.t || '');
  if (!id || !safeEq(sign('approve:' + id), t)) return res.status(403).send('Link not valid');
  let o = await get(id); if (!o) return res.status(404).send('Order not found');
  let msg = '';
  if (req.method === 'POST') { o = await sendToPrint(id); msg = o.status === 'sent' ? 'Sent to Teemill.' : 'Not sent: ' + (o.error || o.status); }
  const canSend = ['review', 'error', 'paid'].indexOf(o.status) > -1;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src https: http://localhost:3000; style-src 'unsafe-inline'; form-action 'self'");
  res.setHeader('Cache-Control', 'no-store');
  res.send('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Order ' + esc(o.number) + '</title>' +
    '<style>body{font:16px/1.5 system-ui,sans-serif;max-width:44rem;margin:2rem auto;padding:0 16px;color:#171717;background:#fff}img{width:180px;height:180px;object-fit:contain;background:#eee;border-radius:8px}li{margin-bottom:1rem}button{font:inherit;padding:.6rem 1.2rem;border-radius:8px;border:0;background:#171717;color:#fff;cursor:pointer}.m{padding:.75rem;background:#F2F5FF;border-radius:8px}</style>' +
    '<h1>Order ' + esc(o.number) + '</h1><p>Status: <strong>' + esc(o.status) + '</strong>' + (o.error ? ' · ' + esc(o.error) : '') + '</p>' + (msg ? '<p class=m>' + esc(msg) + '</p>' : '') +
    '<p>Going to ' + esc(o.ship && o.ship.name) + ', ' + esc(o.ship && o.ship.postcode) + ' · ' + esc(o.email) + '</p><ol>' +
    o.items.map((it) => '<li><img src="' + esc(it.designUrl) + '" alt=""><br>' + esc(PRODUCTS[it.product].name + ', ' + it.colour + (it.size ? ', ' + it.size : '') + ', ' + it.placement + ' × ' + it.qty) +
      (it.cap ? '<br>Words: "' + esc(it.cap.text) + '"' : '') + (it.desc ? '<br>Made from: ' + esc(it.desc) : '') + (it.review ? '<br><strong>Flagged for a look</strong>' : '') + '</li>').join('') + '</ol>' +
    (canSend ? '<form method=post><button>Approve and send to print</button></form><p>Not printing it? Refund the payment in Stripe and email the customer.</p>' : ''));
}
