/* Teemill Public API (https://api.teemill.com, Bearer private key, ?project=<your project>).
   Per bag item: create a hidden product on the matching blank with our print file, then order its variant and confirm shipping.
   Request shapes come from Teemill's published OpenAPI clients (@teemill/product-catalog, @teemill/orders).
   Test with a real Teemill sandbox order before launch: field names like colour values must match Teemill exactly. */
const { PRODUCTS, TEEMILL_SIZES, mock } = require('./config');

const BASE = 'https://api.teemill.com';
async function tm(method, path, body) {
  const url = BASE + path + (path.indexOf('?') > -1 ? '&' : '?') + 'project=' + encodeURIComponent(process.env.TEEMILL_PROJECT || '');
  const r = await fetch(url, { method, headers: { authorization: 'Bearer ' + (process.env.TEEMILL_API_KEY || ''), 'content-type': 'application/json', accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (e) { /* not json */ }
  if (!r.ok) throw Object.assign(new Error('Teemill ' + method + ' ' + path + ' ' + r.status + ': ' + text.slice(0, 400)), { status: r.status });
  return j;
}

const PLACEMENT = { front: 'front', chest: 'left' };   // Teemill places a small left-chest print with placement "left"

async function createItemProduct(item, printUrl, ref) {
  const pr = PRODUCTS[item.product];
  if (mock.teemill) return 'mock-variant-' + ref;
  if (!pr.gfn) throw new Error('Set TEEMILL_GFN_' + item.product.toUpperCase() + ' (run npm run teemill:catalog)');
  const attributes = [{ name: 'Colour', value: pr.colours[item.colour] || item.colour }];
  if (pr.sizes) attributes.push({ name: 'Size', value: TEEMILL_SIZES[item.size] || item.size });
  const product = await tm('POST', '/v1/catalog/products', {
    gfnProductRef: pr.gfn, title: 'Custom ' + pr.name + ' ' + ref, enabled: false, includeInDataFeeds: false, internalTags: ['htbt-custom'],
    variants: [{ attributes, retailPrice: { amount: pr.price / 100, currencyCode: 'GBP' },
      applications: [{ technology: pr.technology, placement: PLACEMENT[item.placement] || 'front', src: printUrl }] }]
  });
  const v = product && product.variants && product.variants[0];
  if (!v || !v.ref) throw new Error('Teemill product created without a variant ref: ' + JSON.stringify(product).slice(0, 300));
  return v.ref;
}

/* order: { number, email, phone, ship: { name, line1, line2, city, postcode }, note, lines: [{ variantRef, qty }] } */
async function placeOrder(order) {
  if (mock.teemill) return { id: 'mock-order-' + order.number, shipping: 'Mock standard' };
  const o = await tm('POST', '/v1/orders', {
    merchantReference: order.number,
    contactInformation: { email: order.email, phone: order.phone || undefined },
    shippingAddress: { contactName: order.ship.name, line1: order.ship.line1, line2: order.ship.line2 || undefined, city: order.ship.city, postalCode: order.ship.postcode, country: 'GB' },
    items: order.lines.map((l) => ({ variantRef: l.variantRef, quantity: l.qty })),
    packingNotes: order.note ? [{ text: order.note }] : undefined
  });
  /* Pick the cheapest shipping method on each fulfilment, then confirm so it goes to print */
  const fulfillments = (o.fulfillments || []).map((f) => {
    const m = (f.availableShippingMethods || []).slice().sort((a, b) => ((a.totalPrice && a.totalPrice.amount) || 0) - ((b.totalPrice && b.totalPrice.amount) || 0))[0];
    return { fulfillmentId: f.id, shippingMethodId: m && m.id, name: m && m.name };
  }).filter((f) => f.fulfillmentId && f.shippingMethodId);
  if (!fulfillments.length) throw new Error('Teemill order ' + o.id + ' has no shipping methods to confirm');
  await tm('POST', '/v1/orders/' + encodeURIComponent(o.id) + '/confirm', { fulfillments: fulfillments.map(({ fulfillmentId, shippingMethodId }) => ({ fulfillmentId, shippingMethodId })) });
  return { id: o.id, shipping: fulfillments.map((f) => f.name).join(', ') };
}

module.exports = { tm, createItemProduct, placeOrder };
