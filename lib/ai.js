/* Claude calls (Anthropic Messages API). MOCK_AI=1 returns a stand-in drawing so the whole flow can be tested for free. */
const { models, mock } = require('./config');

const API = 'https://api.anthropic.com/v1/messages';

async function call({ model, prompt, image, maxTokens, signal }) {
  const content = [];
  if (image) content.push({ type: 'image', source: { type: 'base64', media_type: image.type, data: image.data } });
  content.push({ type: 'text', text: prompt });
  const r = await fetch(API, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY || '', 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: 'user', content }] })
  });
  if (r.status === 429 || r.status === 529) throw Object.assign(new Error('Claude is busy'), { code: 'rate_limited' });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    console.error('[ai] ' + r.status + ' ' + body.slice(0, 300));
    throw Object.assign(new Error('Claude error ' + r.status), { code: r.status === 400 && /image/i.test(body) ? 'image_rejected' : 'upstream_error' });
  }
  const j = await r.json();
  const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  if (j.stop_reason === 'refusal') throw Object.assign(new Error('refused'), { code: 'refused' });
  return { text, truncated: j.stop_reason === 'max_tokens', usage: j.usage };
}

const MOCK_SVG = (i) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><circle cx="200" cy="200" r="150" fill="' + ['#F2B705', '#2EC4F1', '#FF4FA3'][i % 3] + '"/>' +
  '<g fill="none" stroke="#141414" stroke-width="10" stroke-linecap="round"><circle cx="150" cy="170" r="18"/><circle cx="250" cy="170" r="18"/><path d="M130 250Q200 320 270 250"/></g></svg>';

async function draw(prompt, image, i, signal) {
  if (mock.ai) { await new Promise((r) => setTimeout(r, 400)); return { text: MOCK_SVG(i), truncated: false }; }
  return call({ model: models.draw, prompt, image, maxTokens: 16000, signal });
}

/* Yes/no checks answered as JSON. Fails open (returns null) so an outage never blocks an order; the owner gets flagged items instead. */
async function checkJson(prompt, image) {
  if (mock.ai) return /\b(hate-test)\b/i.test(prompt) ? { hate: true } : { hate: false, explicit: false };
  try {
    const r = await call({ model: models.check, prompt, image, maxTokens: 50 });
    const m = r.text.match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null;
  } catch (e) { console.error('[ai check]', e.message); return null; }
}

module.exports = { draw, checkJson };
