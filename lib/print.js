/* Builds the print file for one bag item: the design (drawn SVG or the customer's photo) plus the optional caption,
   at the printer's size, as a transparent PNG. Caption letters become outlines so the printer never needs our fonts. */
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');
const { Resvg } = require('@resvg/resvg-js');
const { PRODUCTS, DARK } = require('./config');

const FONT_FILES = {
  marker: ['permanent-marker', 'permanent-marker-latin-400-normal.woff', false],
  bold: ['bricolage-grotesque', 'bricolage-grotesque-latin-800-normal.woff', true],
  type: ['special-elite', 'special-elite-latin-400-normal.woff', false],
  script: ['yellowtail', 'yellowtail-latin-400-normal.woff', false]
};
const FONTS = {};
function font(k) {
  const f = FONT_FILES[k] || FONT_FILES.marker;
  if (!FONTS[k]) {
    const buf = fs.readFileSync(path.join(process.cwd(), 'node_modules', '@fontsource', f[0], 'files', f[1]));
    FONTS[k] = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  }
  return { font: FONTS[k], upper: f[2] };
}

/* Remove anything that could reach outside the file. resvg runs no scripts, but it can load files from disk for <image>. */
function sanitizeSvg(svg) {
  let s = String(svg || '');
  const a = s.search(/<svg[\s>]/i); const b = s.toLowerCase().lastIndexOf('</svg>');
  if (a < 0 || b < 0) throw new Error('not an svg');
  s = s.slice(a, b + 6)
    .replace(/<(script|foreignObject|style|iframe|a|text)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|foreignObject|image|iframe|use)\b[^>]*\/?>/gi, (m) => (/^<use\b/i.test(m) && /href\s*=\s*["']#/i.test(m) ? m : ''))
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none');
  /* a dilate with a big radius takes minutes at print size: swap it for the blur + threshold edge finish.js uses */
  s = s.replace(/<feMorphology\b[^>]*operator="dilate"[^>]*result="(\w+)"[^>]*\/>/gi, '<feGaussianBlur in="SourceAlpha" stdDeviation="5"/><feComponentTransfer result="$1"><feFuncA type="linear" slope="24" intercept="-0.6"/></feComponentTransfer>');
  return s;
}

/* Place one SVG inside another: swap the root's size for our box. */
function nest(svg, x, y, w, h) {
  return svg.replace(/<svg\b([^>]*)>/i, (m, attrs) => {
    const kept = attrs.replace(/\s(width|height|x|y|preserveAspectRatio)\s*=\s*("[^"]*"|'[^']*')/gi, '');
    return '<svg' + kept + ' x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid meet">';
  });
}

function captionPath(cap, cx, baseline, size, maxW, fill) {
  const f = font(cap.font); const text = f.upper ? cap.text.toUpperCase() : cap.text;
  let p = f.font.getPath(text, 0, 0, size); let bb = p.getBoundingBox(); let w = bb.x2 - bb.x1;
  const scale = w > maxW ? maxW / w : 1;
  const d = p.toPathData(2);
  const tx = cx - (bb.x1 + w / 2) * scale;
  return { svg: '<path d="' + d + '" fill="' + fill + '" transform="translate(' + tx.toFixed(1) + ' ' + baseline.toFixed(1) + ') scale(' + scale.toFixed(4) + ')"/>', height: (bb.y2 - bb.y1) * scale };
}

/* item: { product, colour, placement, cap?, design: { svg } | { photo: { buf, type } } } -> PNG buffer */
function renderPrint(item) {
  const pr = PRODUCTS[item.product]; if (!pr) throw new Error('unknown product');
  const area = (item.placement === 'chest' && pr.print.chest) || pr.print.front, W = area.w, H = area.h;
  const cap = item.cap && item.cap.text && item.cap.text.trim() ? item.cap : null;
  const fill = DARK.indexOf(item.colour) > -1 ? '#F6F1E7' : '#171717';
  const capSize = (S) => 0.175 * S, gap = (S) => 0.06 * S;
  /* design size: as large as fits with room for the caption line */
  let S = Math.min(W, H);
  if (cap) S = Math.min(W, H / (1 + capSize(1) * 1.25 + gap(1)));
  S = Math.floor(S);
  const x = Math.round((W - S) / 2);
  let parts = [], dy = 0;
  if (cap && cap.pos === 'above') {
    const c = captionPath(cap, W / 2, capSize(S) * 0.85, capSize(S), Math.min(0.92 * W, 1.3 * S), fill);
    parts.push(c.svg); dy = Math.round(capSize(S) * 1.25 + gap(S));
  }
  if (item.design.svg) parts.push(nest(sanitizeSvg(item.design.svg), x, dy, S, S));
  else if (item.design.photo) parts.push('<image x="' + x + '" y="' + dy + '" width="' + S + '" height="' + S + '" preserveAspectRatio="xMidYMid meet" href="data:' + item.design.photo.type + ';base64,' + item.design.photo.buf.toString('base64') + '"/>');
  if (cap && cap.pos !== 'above') parts.push(captionPath(cap, W / 2, dy + S + gap(S) + capSize(S) * 0.85, capSize(S), Math.min(0.92 * W, 1.3 * S), fill).svg);
  const usedH = Math.ceil(dy + S + (cap && cap.pos !== 'above' ? gap(S) + capSize(S) * 1.25 : 0));
  const doc = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' +
    '<g transform="translate(0 ' + Math.max(0, Math.floor((H - usedH) * (item.product === 'mug' ? 0.5 : 0))) + ')">' + parts.join('') + '</g></svg>';
  const png = new Resvg(doc, { fitTo: { mode: 'width', value: W }, background: 'rgba(0,0,0,0)', font: { loadSystemFonts: false } }).render().asPng();
  return png;
}

module.exports = { renderPrint, sanitizeSvg };
