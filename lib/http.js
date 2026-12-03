/* Small helpers shared by the API routes: guest cookie, client IP, JSON errors, body limits. */
const crypto = require('crypto');
const { secret } = require('./config');

function sign(v) { return crypto.createHmac('sha256', secret()).update(v).digest('base64url').slice(0, 24); }
function safeEq(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

/* Anonymous visitor id in a signed, http-only cookie. No account needed; it only ties tries and designs to this browser. */
function guest(req, res) {
  const m = /(?:^|;\s*)htbt_g=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)/.exec(req.headers.cookie || '');
  if (m && safeEq(sign(m[1]), m[2])) return m[1];
  const id = crypto.randomBytes(12).toString('base64url');
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', 'htbt_g=' + id + '.' + sign(id) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + 60 * 60 * 24 * 180 + secure);
  return id;
}
function ip(req) { return String(req.headers['x-real-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || 'unknown').trim(); }
function fail(res, status, code, message) { res.status(status).json({ code, message }); }
function only(req, res, method) { if (req.method !== method) { res.setHeader('Allow', method); fail(res, 405, 'method', 'Use ' + method); return false; } return true; }
/* Same-origin check for POSTs from the shop page (blocks other sites from spending tries on a visitor's behalf) */
function sameOrigin(req) {
  const o = req.headers.origin; if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch (e) { return false; }
}
const today = () => new Date().toISOString().slice(0, 10);

module.exports = { sign, safeEq, guest, ip, fail, only, sameOrigin, today };
