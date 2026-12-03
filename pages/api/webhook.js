import stripe from '../../lib/stripe';
import { onPaid } from '../../lib/orders';
import { waitUntil } from '@vercel/functions';

export const config = { api: { bodyParser: false } };

/* Stripe calls this when a payment completes. Answers fast, then builds print files and sends the order to Teemill. */
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const chunks = []; for await (const c of req) chunks.push(c);
  let event;
  try { event = stripe().webhooks.constructEvent(Buffer.concat(chunks), req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET || ''); }
  catch (e) { return res.status(400).send('Bad signature'); }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const s = event.data.object;
    if (s.payment_status === 'paid' && s.metadata && s.metadata.orderId) {
      const sh = s.shipping_details || (s.collected_information && s.collected_information.shipping_details) || {}, a = sh.address || {};
      const note = ((s.custom_fields || []).find((f) => f.key === 'giftnote') || {}).text;
      const payment = { email: s.customer_details && s.customer_details.email, phone: s.customer_details && s.customer_details.phone, paymentIntent: s.payment_intent,
        ship: { name: sh.name || (s.customer_details && s.customer_details.name), line1: a.line1, line2: a.line2, city: a.city, postcode: a.postal_code }, note: (note && note.value) || '' };
      waitUntil(onPaid(s.metadata.orderId, payment).catch((e) => console.error('[webhook]', e)));
    }
  }
  res.json({ received: true });
}
