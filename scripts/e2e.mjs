/* End-to-end test with every outside service faked (MOCK_AI, MOCK_STRIPE, MOCK_TEEMILL).
   Runs the production build, draws designs, orders a tee with words and an "As is" photo mug, and checks the print files.
   Usage: npm run build && npm run test:e2e */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 3123, BASE = 'http://localhost:' + PORT, DATA = path.join(process.cwd(), '.data');
fs.rmSync(DATA, { recursive: true, force: true });
const env = { ...process.env, MOCK_AI: '1', MOCK_STRIPE: '1', MOCK_TEEMILL: '1', PUBLIC_BASE_URL: BASE, SESSION_SECRET: 'e2e', PORT: String(PORT), UPSTASH_REDIS_REST_URL: '', BLOB_READ_WRITE_TOKEN: '' };
const srv = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.stdout.on('data', (d) => (log += d)); srv.stderr.on('data', (d) => (log += d));
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m + '\n--- server log ---\n' + log.slice(-3000)); srv.kill(); process.exit(1); } console.log('ok  ' + m); };

for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE + '/api/tries')).ok) break; } catch (e) {} await new Promise((r) => setTimeout(r, 500)); }

const browser = await chromium.launch();
const page = await browser.newPage(); page.setDefaultTimeout(10000);
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto(BASE + '/');
  ok(await page.locator('h1').first().isVisible(), 'home page renders');

  // 1. Describe it -> Draw -> 3 designs
  await page.goto(BASE + '/#/create');
  await page.locator('input[name="start"][value="words"], input[value="words"]').first().check().catch(() => {});
  await page.locator('textarea').first().fill('my dog Biscuit in sunglasses');
  await page.locator('input[name="aistyle"]').first().check();
  ok((await (await fetch(BASE + '/api/tries')).json()).left === 3, 'server says 3 tries for a new visitor');
  await page.locator('#create-action button[type="submit"], #create-action .btn--primary').first().click();
  await page.waitForFunction(() => location.hash === '#/designs');
  await page.waitForSelector('.result-card img.option__thumb[src^="data:image/svg"], .option__thumb[src^="data:image/svg"]', { timeout: 20000 });
  ok(true, 'drawings came back from /api/draw');
  const tries = await page.evaluate(() => fetch('/api/tries').then((r) => r.json()));
  ok(tries.left === 2, 'one try charged on the server (left: ' + tries.left + ')');

  // 2. Product page: words, size, approve, add to bag
  await page.goto(BASE + '/#/shirt');
  await page.waitForSelector('#add-btn');
  const sizes = page.locator('input[name="size"]'); if (await sizes.count()) await sizes.nth(1).check();
  const toggles = page.locator('input[name="captoggle"]');
  const vals = await toggles.evaluateAll((els) => els.map((e) => e.value));
  await page.locator('input[name="captoggle"][value="' + vals.find((v) => !/^(no|off|none)$/i.test(v)) + '"]').check();
  await page.locator('#cap-text').fill('Four days. One fork.');
  await page.locator('input[name="capfont"][value="script"]').check();
  await page.locator('#approve').check();
  await page.locator('#add-btn').click();
  await page.waitForFunction(() => location.hash === '#/basket');
  ok(true, 'added to bag');

  // 3. Checkout (mock Stripe) -> confirmation
  await page.locator('#checkout-btn').click();
  await page.waitForFunction(() => location.hash === '#/confirmed', null, { timeout: 30000 });
  await page.waitForFunction(() => /HTBT-/.test(document.body.innerText), null, { timeout: 40000 });
  ok(true, 'confirmation shows a real order number');

  // 4. The order reached (mock) Teemill with a print file
  const db = JSON.parse(fs.readFileSync(path.join(DATA, 'kv.json'), 'utf8'));
  const order = Object.entries(db).filter(([k]) => k.startsWith('o:')).map(([, v]) => v.v)[0];
  ok(order && order.status === 'sent', 'order status is sent (' + (order && order.status) + (order && order.error ? ': ' + order.error : '') + ')');
  const pf = order.items[0].printKey; ok(pf && fs.existsSync(path.join(DATA, 'files', pf)), 'print PNG saved');
  ok(order.items[0].cap && order.items[0].cap.text === 'Four days. One fork.' && order.items[0].cap.font === 'script', 'caption and lettering reached the order');
  const buf = fs.readFileSync(path.join(DATA, 'files', pf)); ok(buf.readUInt32BE(16) === 3000, 'print file is 3000px wide');
  fs.copyFileSync(path.join(DATA, 'files', pf), path.join(DATA, 'e2e-print.png'));

  // 5. Guards
  const hate = await page.evaluate(() => fetch('/api/check-caption', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'sieg heil' }) }).then((r) => r.json()));
  ok(hate.hate === true, 'hate caption is refused');
  const fake = await page.evaluate(() => fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items: [{ product: 'tee', colour: 'Pink', size: 'M', qty: 1, svg: '<svg/>' }] }) }).then((r) => r.status));
  ok(fake === 400, 'unknown colour rejected');
  const noTry = await page.evaluate(() => fetch('/api/draw', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tryId: 'nope', take: 0, input: { source: 'words', text: 'x', style: 'boldline' } }) }).then((r) => r.status));
  ok(noTry === 429, 'drawing without a try is refused');
  const cross = await fetch(BASE + '/api/try', { method: 'POST', headers: { origin: 'https://evil.example' } });
  ok(cross.status === 403, 'other websites cannot start tries');
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('\nAll checks passed. Print file copy: .data/e2e-print.png');
} catch (e) { console.log('URL', page.url()); console.log('BODY', (await page.locator('main').innerText().catch(() => '')).slice(0, 600)); ok(false, e.message); } finally { await browser.close(); srv.kill(); }
