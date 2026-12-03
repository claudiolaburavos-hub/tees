import { guest, fail, only, sameOrigin } from '../../lib/http';
import { useDraw, charge } from '../../lib/tries';
import { draw } from '../../lib/ai';
import { drawPrompt, AI_STYLES } from '../../lib/prompts';
import { hasHateWord } from '../../lib/moderation';

export const config = { api: { bodyParser: { sizeLimit: '3mb' } } };

/* One drawing. Body: { tryId, take: 0-2, retry, input: { source, text, style, hasCaption }, photo?: data URL (720px JPEG) }
   Replies { text, truncated } with Claude's SVG; the page cleans it and adds the print finish. */
export default async function handler(req, res) {
  if (!only(req, res, 'POST')) return;
  if (!sameOrigin(req)) return fail(res, 403, 'origin', 'Not allowed');
  const g = guest(req, res);
  const b = req.body || {}, inp = b.input || {};
  const take = Number(b.take);
  if (!(take >= 0 && take <= 2) || !AI_STYLES[inp.style] || ['words', 'photo'].indexOf(inp.source) < 0) return fail(res, 400, 'bad_request', 'Missing details');
  const text = String(inp.text || '').slice(0, 400);
  if (inp.source === 'words' && !text.trim()) return fail(res, 400, 'bad_request', 'Describe the picture first');
  if (hasHateWord(text)) return fail(res, 422, 'refused', 'We don\'t print that.');
  let image = null;
  if (inp.source === 'photo') {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo || ''));
    if (!m) return fail(res, 400, 'photo_missing', 'The photo didn\'t come through. Upload it again.');
    image = { type: m[1], data: m[2] };
  }
  if (!(await useDraw(g, String(b.tryId || '')))) return fail(res, 429, 'try_expired', 'Start a new try.');
  const ctl = new AbortController(); req.on('close', () => { if (!res.writableEnded) ctl.abort(); });
  try {
    const r = await draw(drawPrompt({ source: inp.source, text, style: inp.style, who: ['person', 'people', 'pet', 'personpet', 'drawing'].indexOf(inp.who) > -1 ? inp.who : '', hasCaption: !!inp.hasCaption }, take, !!b.retry), image, take, ctl.signal);
    if (/<svg[\s>]/i.test(r.text) && /<path|<circle|<rect|<ellipse|<polygon/i.test(r.text)) await charge(g, b.tryId);
    res.json({ text: r.text, truncated: r.truncated });
  } catch (e) {
    if (ctl.signal.aborted) return;
    fail(res, e.code === 'rate_limited' ? 429 : e.code === 'refused' ? 422 : 502, e.code || 'upstream_error', e.message);
  }
}
