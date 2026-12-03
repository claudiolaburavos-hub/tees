/* Builds the style picker tiles: one original drawing per style (a scruffy dog in sunglasses), finished like a real print. */
const fs = require('fs');
const finishSvg = require("../public/finish.js");
const S = (b) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">' + b + '</svg>';

const head = 'M122 150C118 96 282 96 278 150L290 246C292 318 246 352 200 352C154 352 108 318 110 246Z';
const earL = 'M128 132C78 128 62 214 88 262C104 252 116 212 132 178Z';
const earR = 'M272 132C322 128 338 214 312 262C296 252 284 212 268 178Z';
const tuft = 'M146 118L158 84L176 112L192 74L208 110L226 80L240 116';
const glasses = '<rect x="132" y="178" width="62" height="44" rx="14"/><rect x="206" y="178" width="62" height="44" rx="14"/><path d="M190 194H210" />';

const tiles = {
  boldline: S(
    '<g fill="#141414"><path d="' + earL + '"/><path d="' + earR + '"/>' + glasses.replace('<path d="M190 194H210" />', '') + '<ellipse cx="200" cy="262" rx="20" ry="14"/></g>' +
    '<g fill="none" stroke="#141414" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="' + head + '"/><path d="' + tuft + '"/><path d="M190 196H210"/>' +
    '<path d="M200 276V292M168 300Q200 324 232 300"/><path d="M150 330Q200 344 250 330" stroke-width="7"/></g>' +
    '<g stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M146 192l14-8M220 192l14-8"/></g>'),

  flatcolour: S(
    '<circle cx="200" cy="215" r="170" fill="#F2B705"/><path d="M30 215A170 170 0 0 1 370 215Z" fill="#E5A800"/>' +
    '<path d="' + earL + '" fill="#6B3E22"/><path d="' + earR + '" fill="#6B3E22"/>' +
    '<path d="' + head + '" fill="#E8B27A"/>' +
    '<path d="M200 104C252 104 280 120 278 150L290 246C292 318 246 352 200 352C226 300 214 240 232 200C240 170 214 130 200 104Z" fill="#C98A52"/>' +
    '<path d="M148 112L160 86L176 110L192 76L208 108L226 82L238 114C210 104 180 104 148 112Z" fill="#6B3E22"/>' +
    '<g fill="#1B1B1F">' + glasses + '</g><path d="M190 196H210" stroke="#1B1B1F" stroke-width="6"/>' +
    '<path d="M146 186l18 0M220 186l18 0" stroke="#FF6EBD" stroke-width="6" stroke-linecap="round"/>' +
    '<ellipse cx="200" cy="262" rx="20" ry="14" fill="#2A1A12"/>' +
    '<path d="M200 276V290M172 300Q200 318 228 300" fill="none" stroke="#2A1A12" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M170 312Q200 330 230 312L226 324Q200 336 174 324Z" fill="#E8556B"/>'),

  sticker: S(
    '<g fill="#F2B705"><rect x="40" y="70" width="34" height="14" rx="3" transform="rotate(-20 57 77)"/><rect x="320" y="300" width="36" height="14" rx="3"/></g>' +
    '<g fill="#3155EF"><rect x="318" y="86" width="30" height="14" rx="3" transform="rotate(25 333 93)"/><rect x="46" y="300" width="26" height="12" rx="3"/></g>' +
    '<g fill="#2BB673"><rect x="60" y="120" width="22" height="10" rx="3"/><rect x="328" y="250" width="22" height="10" rx="3" transform="rotate(-15 339 255)"/></g>' +
    '<g stroke="#1D1D2B" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="' + earL + '" fill="#8A5A3B"/><path d="' + earR + '" fill="#8A5A3B"/><path d="' + head + '" fill="#F5D7A8"/>' +
    '<path d="M146 118L158 84L176 112L192 74L208 110L226 80L240 116" fill="#8A5A3B"/>' +
    '<g fill="#232946">' + glasses + '</g>' +
    '<ellipse cx="200" cy="262" rx="20" ry="14" fill="#1D1D2B"/><path d="M168 298Q200 330 232 298Z" fill="#E8556B"/></g>' +
    '<path d="M146 192l14-8M220 192l14-8" stroke="#9FD8FF" stroke-width="6" stroke-linecap="round"/>'),

  riso: S(
    '<path d="' + head + '" fill="#FFB3D6"/><path d="' + earL + '" fill="#4B2A7A"/><path d="' + earR + '" fill="#4B2A7A"/>' +
    '<g fill="none" stroke="#3A1E63" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="' + head + '"/><path d="' + tuft + '"/>' +
    '<path d="M150 300l10 10M160 318l10 10M240 300l-10 10M232 318l-10 10M268 230l8 14M264 256l8 14M126 230l-8 14M130 256l-8 14" stroke-width="3.5"/>' +
    '<path d="M200 276V292M168 300Q200 324 232 300"/></g>' +
    '<g fill="#3A1E63">' + glasses.replace('<path d="M190 194H210" />', '') + '<ellipse cx="200" cy="262" rx="19" ry="13"/></g><path d="M190 196H210" stroke="#3A1E63" stroke-width="6"/>' +
    '<g stroke="#FFB3D6" stroke-width="4" stroke-linecap="round"><path d="M146 192l12-7M150 204l10-6M220 192l12-7M224 204l10-6"/></g>'),

  poster: S(
    '<rect x="70" y="40" width="260" height="330" fill="#D7262F"/>' +
    '<path d="' + earL + '" fill="#1A0A0A"/><path d="' + earR + '" fill="#1A0A0A"/><path d="' + head + '" fill="#1A0A0A"/>' +
    '<path d="M214 150C250 160 268 200 262 236C256 280 236 320 206 334C224 300 230 262 216 228C206 204 204 178 214 150Z" fill="#FFF1D6"/>' +
    '<g fill="#D7262F"><rect x="132" y="178" width="62" height="44" rx="22"/><rect x="206" y="178" width="62" height="44" rx="22"/></g>' +
    '<g stroke="#FFF1D6" stroke-width="3"><path d="M140 190H186M138 200H188M140 210H186M214 190H260M212 200H262M214 210H260"/></g>' +
    '<ellipse cx="200" cy="262" rx="18" ry="12" fill="#D7262F"/>' +
    '<g fill="#FFF1D6"><path d="M150 352L170 330L190 352ZM190 352L210 330L230 352ZM230 352L250 330L270 352Z"/></g>' +
    '<path d="M146 118L158 84L176 112L192 74L208 110L226 80L240 116Z" fill="#1A0A0A"/>'),

  popink: S(
    '<defs><pattern id="gr" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#2EC4F1"/><path d="M0 0H14V14" fill="none" stroke="#0B6E99" stroke-width="2.5"/></pattern></defs>' +
    '<path d="M110 200C116 150 168 132 206 150C214 196 186 246 150 268C128 258 108 236 110 200Z" fill="#FF4FA3" fill-opacity=".88"/>' +
    '<path d="M214 236C246 224 284 232 292 262C288 312 252 346 212 350C200 318 196 268 214 236Z" fill="url(#gr)" fill-opacity=".9"/>' +
    '<path d="M150 96C176 82 230 84 252 104L244 132L156 132Z" fill="#2EC4F1" fill-opacity=".85"/>' +
    '<g fill="#141414"><path d="' + earL + '"/><path d="' + earR + '"/>' + glasses.replace('<path d="M190 194H210" />', '') + '<ellipse cx="200" cy="262" rx="19" ry="13"/></g>' +
    '<g fill="none" stroke="#141414" stroke-linecap="round" stroke-linejoin="round"><path d="' + head + '" stroke-width="4.5"/><path d="' + tuft + '" stroke-width="4"/><path d="M190 196H210M200 276V292M168 300Q200 324 232 300" stroke-width="4"/>' +
    '<path d="M150 236l12 6M146 248l14 6M144 260l14 6M150 300l16-4M152 312l14-6M250 300l-16-4M248 312l-14-6M256 236l-12 6M260 248l-14 6M176 150l6 12M190 146l4 12M206 146l-2 12M222 150l-6 12M170 334q30 10 60 0M160 324q40 14 80 0" stroke-width="1.6"/></g>' +
    '<path d="M146 192l14-8M220 192l14-8" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'),

  stencil: S(
    '<rect x="60" y="40" width="280" height="330" fill="none" stroke="#111" stroke-width="12"/>' +
    '<path d="' + earL + '" fill="#111"/><path d="' + earR + '" fill="#111"/>' +
    '<path d="M122 150C118 96 200 96 200 104L200 352C154 352 108 318 110 246Z" fill="#111"/>' +
    '<path d="M146 118L158 84L176 112L192 74L208 110L226 80L240 116L238 130H150Z" fill="#111"/>' +
    '<g fill="#111"><rect x="132" y="178" width="62" height="44" rx="14"/><rect x="206" y="178" width="62" height="44" rx="14"/><rect x="190" y="190" width="20" height="8"/>' +
    '<path d="M180 256C186 246 214 246 220 256C222 270 178 270 180 256Z"/><path d="M168 300Q200 330 232 300L226 296Q200 316 174 296Z"/>' +
    '<path d="M260 240L286 250C284 300 250 338 212 346L214 334C246 322 266 290 260 240Z"/></g>' +
    '<path d="M148 192l16-9M152 206l8-5" stroke="#fff" stroke-width="5"/>')
};

fs.mkdirSync('public/assets/designs', { recursive: true });
for (const [k, svg] of Object.entries(tiles)) fs.writeFileSync('public/assets/designs/ai-style-' + k + '.svg', finishSvg(svg, k));
console.log(Object.keys(tiles).join(' '));
