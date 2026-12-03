/* Lists Teemill's blank products (GFN catalogue) so you can fill in TEEMILL_GFN_TEE / _HOODIE / _TOTE / _MUG,
   and shows the exact colour and size names each one accepts (they must match lib/config.js exactly).
   Usage: TEEMILL_API_KEY=... TEEMILL_PROJECT=... node scripts/teemill-catalog.mjs [search words]
   Endpoint names come from Teemill's API reference; if one 404s, check https://teemill.com/developer for the current path. */
const key = process.env.TEEMILL_API_KEY, project = process.env.TEEMILL_PROJECT;
if (!key || !project) { console.error('Set TEEMILL_API_KEY and TEEMILL_PROJECT first.'); process.exit(1); }
const search = process.argv.slice(2).join(' ');
const get = async (p) => {
  const r = await fetch('https://api.teemill.com' + p + (p.includes('?') ? '&' : '?') + 'project=' + encodeURIComponent(project), { headers: { authorization: 'Bearer ' + key, accept: 'application/json' } });
  if (!r.ok) throw new Error(p + ' -> ' + r.status + ' ' + (await r.text()).slice(0, 300));
  return r.json();
};
const list = await get('/v1/gfn/catalog/products' + (search ? '?search=' + encodeURIComponent(search) : ''));
const products = list.products || list.data || list;
for (const p of products) {
  console.log('\n' + (p.title || p.name) + '\n  ref: ' + (p.ref || p.id));
  try {
    const v = await get('/v1/gfn/catalog/variants?productId=' + encodeURIComponent(p.id || p.ref) + '&pageSize=500');
    const variants = v.variants || v.data || v; const attrs = {};
    for (const x of variants) for (const a of x.attributes || []) (attrs[a.name] = attrs[a.name] || new Set()).add(a.value);
    for (const [n, vals] of Object.entries(attrs)) console.log('  ' + n + ': ' + [...vals].join(', '));
  } catch (e) { console.log('  (variants: ' + e.message + ')'); }
}
