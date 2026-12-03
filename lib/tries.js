/* Tries: each "Draw" is one try (3 drawings). Guests get FREE_TRIES, plus EXTRA_TRIES once they add an email.
   A try is only charged once a drawing succeeds, so failures never cost the customer.
   Spend guards: tries per IP per day and a shop-wide daily cap (both counted when a try starts). */
const crypto = require('crypto');
const { kv } = require('./store');
const { limits } = require('./config');
const { today } = require('./http');

const DAY = 60 * 60 * 26;
async function guestRec(g) { return (await kv.get('g:' + g)) || { used: 0, email: null }; }
function allowance(rec) { return limits.freeTries + (rec.email ? limits.extraTries : 0); }
async function status(g) { const r = await guestRec(g); return { left: Math.max(0, allowance(r) - r.used), unlocked: !!r.email, total: allowance(r) }; }

async function start(g, ipAddr) {
  const s = await status(g);
  if (s.left <= 0) return { error: 'no_tries', status: s };
  const ipN = await kv.incr('ip:' + ipAddr + ':' + today(), DAY);
  if (ipN > limits.ipTriesPerDay) return { error: 'ip_limit', status: s };
  const dayN = await kv.incr('day:' + today(), DAY);
  if (dayN > limits.dailyTryCap) { console.error('[tries] daily cap reached: ' + dayN); return { error: 'busy', status: s }; }
  const id = crypto.randomBytes(12).toString('base64url');
  await kv.set('t:' + id, { g, at: Date.now() }, 60 * 30);
  return { tryId: id, status: s };
}
/* Called before each drawing: the try must belong to this guest and still have drawings left */
async function useDraw(g, tryId) {
  const t = await kv.get('t:' + tryId);
  if (!t || t.g !== g) return false;
  const n = await kv.incr('t:' + tryId + ':n', 60 * 30);
  return n <= limits.drawsPerTry;
}
/* First successful drawing charges the try */
async function charge(g, tryId) {
  const n = await kv.incr('t:' + tryId + ':c', 60 * 30);
  if (n !== 1) return;
  const r = await guestRec(g); r.used += 1; await kv.set('g:' + g, r, 60 * 60 * 24 * 180);
}
async function unlock(g, email) {
  const h = crypto.createHash('sha256').update(email.toLowerCase().trim()).digest('base64url');
  const owner = await kv.get('em:' + h);
  if (owner && owner !== g) return { error: 'used' };
  const r = await guestRec(g); r.email = email.trim(); await kv.set('g:' + g, r, 60 * 60 * 24 * 180);
  await kv.set('em:' + h, g, 60 * 60 * 24 * 365);
  return { status: await status(g) };
}
module.exports = { status, start, useDraw, charge, unlock };
