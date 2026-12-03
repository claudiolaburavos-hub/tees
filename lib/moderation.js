/* Hate is never printed. Everything else is allowed; brand, character and famous-people words only flag the order for a human look. */
const { hateWords, reviewWords } = require('./config');
const { checkJson } = require('./ai');
const { CAPTION_CHECK } = require('./prompts');

const norm = (s) => ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const hit = (s, list) => { const t = norm(s); return list.some((w) => t.indexOf(norm(w)) > -1); };

const hasHateWord = (s) => hit(s, hateWords);
const needsReview = (s) => hit(s, reviewWords);
async function captionIsHate(text) {
  if (!text) return false;
  if (hasHateWord(text)) return true;
  const r = await checkJson(CAPTION_CHECK(String(text).replace(/[<>]/g, '')));
  return !!(r && r.hate === true);
}
module.exports = { hasHateWord, needsReview, captionIsHate };
