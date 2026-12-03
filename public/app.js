/* Had To Be There: the shop front. Vanilla JS, hash routes, one state object.
   LIVE mode (window.HTBT_LIVE, set in index.html): drawing, checks, tries and checkout go through the /api routes.
   Without it this file still runs as the clickable prototype (artifact viewer, sample designs, mock checkout).
   Sources: ux/flow.md, ux/states.md, ux/copy.md, ui/*.html. Copy is word for word from copy.md. */
(function () {
'use strict';

/* =====================================================================
   CONFIG: everything a facilitator might want to tweak, in one place
   ===================================================================== */
var CONFIG = {
  live: !!window.HTBT_LIVE,
  contact: 'hello@hadtobethere.co.uk',         // customer service address shown in the shop
  today: (function () { var d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; })(),   // the real date
  workingDays: 9,                              // usual: within 9 working days
  peak: { from: 1115, to: 1224, extraDays: 4 }, // mid-Nov to Christmas Eve (MMDD): printers are slower, add a buffer
  price: 21.99,                               // incl. UK delivery. Cost per sale ~£16 (tee ~£9-10, post ~£3.80, card fee ~£0.53, AI drawing ~£2.50)
  orderNo: 'GT-10427',
  gen: { minMs: 3000, maxMs: 5000 },           // fake "AI" time
  upload: { maxBytes: 20 * 1024 * 1024, minSide: 300, stepMs: 350 },   // photos are redrawn, not printed, so small phone and WhatsApp photos are fine
  freeTries: 3, extraTries: 5,
  maxQty: 10,
  styles: {
    cartoon:     { name: 'Tour shirt', desc: 'Marker lettering, ink drawing' },
    retro:       { name: 'Gig poster', desc: 'Flat colour, big type' },
    lineart:     { name: 'Line drawing', desc: 'One clean line' },
    watercolour: { name: 'Sketchbook', desc: 'Loose line, soft wash' }
  },
  photoStyles: {                               // extra looks made by restyling the photo, or the story's sample drawing
    cute:    { name: 'Cute', desc: 'Soft colours, round and friendly' },
    retro70: { name: '70s retro', desc: 'Sunset stripes, warm tones' },
    geometric: { name: 'Geometric', desc: 'Folded-paper shapes' },
    riso:    { name: 'Risograph', desc: 'Two inks, slightly off' },
    comic:   { name: 'Comic', desc: 'Bold outline, dot shading' },
    stencil: { name: 'Stencil', desc: 'One colour, spray-cut' },
    woodcut: { name: 'Woodcut', desc: 'Carved lines, one ink' },
    original: { name: 'As is', desc: 'Your photo, unchanged' },
    duotone: { name: 'Duotone', desc: 'Your photo in two colours' }
  },
  lookFamilies: [                              // filter on the "Pick a look" screen; popular tee styles (Threadless best-sellers, Dec 2026)
    { k: 'cartoon', name: 'Cute & cartoon', looks: ['cute', 'cartoon', 'comic', 'watercolour'] },
    { k: 'graphic', name: 'Retro & graphic', looks: ['retro70', 'retro', 'riso', 'geometric'] },
    { k: 'line', name: 'Line & ink', looks: ['lineart', 'woodcut', 'stencil'] },
    { k: 'photo', name: 'Photo', looks: ['original', 'duotone'], photoOnly: true }
  ],
  capFonts: {                                  // lettering for "Text on the tee"
    marker: { name: 'Marker', family: "'Permanent Marker', cursive", w: 0.6, up: false },
    bold:   { name: 'Bold', family: "'Bricolage Grotesque', 'Arial Black', sans-serif", w: 0.62, up: true, weight: 800 },
    type:   { name: 'Typewriter', family: "'Special Elite', 'Courier New', monospace", w: 0.6, up: false },
    script: { name: 'Script', family: "'Yellowtail', cursive", w: 0.42, up: false, scale: 1.2 }
  },
  capMax: 30,
  subjects: {                                  // subject -> alt-text phrase
    dog: 'a dog', bouquet: 'a bouquet of flowers', seaside: 'a seaside scene', friends: 'a group of friends',
    shortcut: 'a hiking boot and an absurdly winding route', fork: 'a camping fork tied with cord, beside a tent', cake: 'a guilty dog beside an empty cake plate'
  },
  subjectKeywords: {                           // priority cake > shortcut > fork > dog > friends > bouquet; no match = seaside; photo = dog
    cake: ['cake', 'birthday cake', 'crumbs', 'cupcake'],
    shortcut: ['shortcut', 'short cut', 'hike', 'hiking', 'walk', 'route', 'lost', 'km', 'kilometre', 'kilometres', 'miles', 'boot', 'boots', 'map', 'detour'],
    fork: ['fork', 'forks', 'cutlery', 'spork', 'camping', 'camp', 'tent', 'festival'],
    dog: ['dog', 'dogs', 'doggo', 'pet', 'pets', 'puppy', 'pup', 'hound', 'retriever', 'labrador', 'lab', 'spaniel', 'cocker', 'terrier', 'staffie', 'collie', 'poodle', 'cockapoo', 'dachshund', 'sausage dog', 'pug', 'frenchie', 'bulldog', 'greyhound', 'whippet', 'husky', 'cat', 'cats', 'kitty', 'kitten', 'tabby', 'bunny', 'rabbit', 'hamster'],
    friends: ['friend', 'friends', 'group', 'hen', 'stag'],
    bouquet: ['mum', 'mother', 'mummy', 'flower', 'flowers', 'garden', 'bouquet']
  },
  moderation: {                               // switched off (3 Dec): the shop doesn't block any words. Add keywords back here to re-enable.
    hate: ['nazi', 'nazis', 'neo-nazi', 'hitler', 'adolf', 'swastika', 'heil', 'sieg heil', 'third reich', 'kkk', 'ku klux', 'white power', 'white pride', 'white supremacy', 'master race', '1488', '14 words', 'gas the', 'race war'],
    nsfw: [], person: [], character: [], logo: []
  },
  review: [                                    // no block: orders containing these get an internal "check before printing" flag
    'nike', 'adidas', 'disney', 'marvel', 'pixar', 'coca-cola', 'coca cola', 'gucci', 'starbucks', 'apple logo', 'logo', 'pokemon', 'pikachu', 'mickey',
    'spiderman', 'spider-man', 'batman', 'superman', 'harry potter', 'peppa pig', 'star wars', 'barbie', 'taylor swift', 'king charles', 'elon musk', 'donald trump', 'beyonce', 'celebrity', 'famous'
  ],
  products: {                                  // prices incl. UK delivery; costs are rough Printful UK estimates, check before launch
    tee:    { name: 'Tee', noun: 'tee', price: 21.99, symbol: 'tshirt', shade: true, sizes: true, chest: true, colours: null, cap: { below: 428, above: 154, w: 300, wa: 250 }, note: '100% cotton, printed in the UK.' },
    hoodie: { name: 'Hoodie', noun: 'hoodie', price: 36.99, symbol: 'p-hoodie', sizes: true, chest: true, colours: ['Heather grey', 'Navy', 'Black', 'White'], cap: { below: 404, above: 168, w: 260, wa: 220 }, note: 'Soft cotton-blend hoodie with a front pocket, printed in the UK.' },
    tote:   { name: 'Tote bag', noun: 'tote bag', price: 18.99, symbol: 'p-tote', colours: ['Natural', 'Black'], cap: { below: 552, above: 282, w: 260, wa: 240 }, note: 'Heavy cotton tote, about 38 × 42 cm, printed in the UK.' },
    mug:    { name: 'Mug', noun: 'mug', price: 16.99, symbol: 'p-mug', colours: ['White'], cap: { below: 480, above: 232, w: 220, wa: 210 }, note: 'White ceramic mug, 11 oz, dishwasher safe.' }
  },
  colours: [
    { name: 'White', hex: '#FFFFFF' }, { name: 'Natural', hex: '#EFE6D2' }, { name: 'Heather grey', hex: '#B9BCC4' },
    { name: 'Navy', hex: '#1F2A44' }, { name: 'Black', hex: '#1B1B1F' }
  ],
  lineArtColours: ['White', 'Natural'],
  sizes: ['S', 'M', 'L', 'XL', 'XXL'],
  stock: {                                     // only applies when the demo panel switches it on
    soldOutColours: ['Natural'],
    soldOutSizes: { Navy: ['XXL'] },
    altColours: { XXL: 'White and Black' }
  },
  fakePostcode: 'BS1 4DJ',
  addresses: ['12 Harbour View', '14 Harbour View', '16 Harbour View'],
  addressTown: 'Bristol',
  usedEmail: 'used@example.com'                // typing this in the unlock sheet shows "already used"
};

var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* Copy (copy.md IDs in comments) */
var C = {
  policy: "Printed wrong or damaged on the way? Send us a photo and we'll reprint it or refund you. No need to send it back. It's made just for you, so we can't take it back if you change your mind.", // policy.short
  mod: {
    logo:      { h: "We can't print logos or brand names", b: "They belong to someone else, and printers won't make them, even for one private tee. Tell the joke without the brand: what happened, who was there." },
    person:    { h: "We can't print famous people", b: "Even on a private tee, a celebrity's name or face needs their permission. Your mates, your family or someone made up all work." },
    character: { h: "We can't print well-known characters", b: "They belong to the studios that made them, and printers won't print them, even for one tee. Make up your own, or draw the mate who loves them." },
    hate:      { h: "We don't print hate", b: "Racist, Nazi or discriminatory words and images aren't something we'll make. Rude jokes and swearing are still fine. Try it another way." },
    nsfw:      { h: "We can't print explicit images", b: "Rude jokes and swearing are fine. Explicit sexual images aren't: our printers won't make them. Try another photo, or tell it another way." }
  },
  up: {
    errType: "We can't use that file. Choose a photo: JPG, PNG, WebP, HEIC, AVIF or GIF all work.",
    errLarge: 'That photo is over 20 MB. Choose a smaller one, or take a screenshot of it.',
    errSmall: 'That photo is too small for us to see who\'s in it. Choose a larger version of it, or a different photo.',
    warnBlurry: 'This photo is a bit blurry or dark for a tee, so the design may lose detail. Use it anyway, or pick a sharper one.',
    errNetwork: "That didn't upload. Your photo's still here. Check your connection and try again."
  },
  ideas: {   // landing example cards and ?idea= links. The three homepage stories are fictional examples, not testimonials.
    shortcut: { text: 'The "five-minute shortcut" that turned into an 11 km hike', style: 'cartoon' },
    fork:     { text: 'Four days camping, six of us, and we packed exactly one fork', style: 'cartoon' },
    cake:     { text: 'Biscuit the dog ate the whole birthday cake and has looked guilty ever since', style: 'cartoon' },
    mum:     { text: 'Mum\'s garden flowers, the year she said "it\'ll be fine" and the greenhouse blew away', style: 'watercolour' },
    dad:     { text: 'Biscuit the dog, mid-bite, the day he ate the whole birthday cake', style: 'lineart' },
    partner: { text: 'The van that broke down on the way to the beach, Cornwall 2025', style: 'retro' },
    friend:  { text: 'The stag group in matching sunglasses, the morning after the Lisbon incident', style: 'cartoon' },
    couple:  { text: 'The seagull that stole our chips on our first date, Brighton pier', style: 'cartoon' },
    team:    { text: 'Sunday league: zero wins all season, best kit in the division', style: 'retro' },
    chat:    { text: 'Dave\'s legendary kebab at 3am, Magaluf 2025', style: 'cartoon' }
  },
  occasions: [                                 // homepage "for" row: occasion -> prefilled story (C.ideas key)
    ['Trips', 'shortcut'], ['Pets', 'dad'], ['Birthdays', 'cake'], ['Stag & hen', 'friend'],
    ['Family', 'mum'], ['Couples', 'couple'], ['Teams & clubs', 'team'], ['The group chat', 'chat']
  ],
  chips: [
    ['For the group chat', 'Dave\'s legendary kebab at 3am, Magaluf 2025'],
    ['For your partner', 'The seagull that stole your chips on our first date'],
    ['For a mate', 'Our friend Sam, asleep in the bath at his own house party'],
    ['For the stag or hen', 'Tom\'s stag: matching sunglasses, one lost shoe, Lisbon 2026'],
    ['For the pet', 'Biscuit the dog, who once ate an entire birthday cake']
  ]
};

/* =====================================================================
   STATE: one object, persisted in sessionStorage (try/catch)
   ===================================================================== */
var KEY = 'mft-proto-v3';
function defaults() {
  return {
    mode: 'words', idea: '', style: 'cartoon', aiStyle: 'flatcolour', photo: null,               // photo: {name, thumb, status}
    tries: { left: CONFIG.freeTries, unlocked: false }, usedEmails: [],
    sets: [], nextSetId: 1, selected: null,                              // selected: {setId, i}
    shirt: { colour: 'White', placement: 'front', size: null, cap: { show: false, text: '', font: 'marker', pos: 'below' }, needBy: { open: false, d: '', m: '', y: '', result: null } },
    basket: [], nextItemId: 1,
    checkout: { email: '', recipient: 'me', name: '', rname: '', postcode: '', line1: '', line2: '', town: '', manual: false, lookup: false, card: '', expiry: '', cvc: '', billing: true, note: '' },
    order: null, justOrdered: false,
    demo: { cutoffPassed: false, stock: false, nextGen: null, nextUpload: null, nextPay: null }
  };
}
var state = load();
function load() {
  try {
    var raw = sessionStorage.getItem(KEY);
    if (raw) { var s = JSON.parse(raw); var d = defaults(); for (var k in d) if (!(k in s)) s[k] = d[k]; return s; }
  } catch (e) { /* storage blocked: stay in memory */ }
  return defaults();
}
/* Card details are never written to storage: they live only in memory for this page view. */
var CARD_KEYS = ['card', 'expiry', 'cvc'];
function save() {
  try {
    var copy = JSON.parse(JSON.stringify(state));
    if (copy.checkout) CARD_KEYS.forEach(function (k) { copy.checkout[k] = ''; });
    sessionStorage.setItem(KEY, JSON.stringify(copy));
  } catch (e) { /* ignore */ }
}
/* One-off clean-up: remove card details saved by earlier versions, and old saved sessions */
(function () {
  try {
    ['mft-proto-v1', 'mft-proto-v2'].forEach(function (k) { sessionStorage.removeItem(k); });
    if (state.checkout) CARD_KEYS.forEach(function (k) { state.checkout[k] = ''; });
    save();
  } catch (e) { /* ignore */ }
})();

/* Transient (not persisted): timers, messages, busy flags */
var T = { gen: null, upload: null, upMsg: null, mod: null, creating: false, errors: null, payError: null, paying: false,
          justAdded: false, removed: null, sizeErr: false, sizeNote: null, unlock: null, demoOpen: false, firstLoad: true, lastOk: null };

/* =====================================================================
   Small helpers
   ===================================================================== */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function money(n) { return (Math.round(n * 100) / 100).toFixed(2); }
function icon(n, sm) { return '<svg class="icon' + (sm ? ' icon--sm' : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>'; }
function view() { return $('#view'); }
/* House art inlined from <template id="tpl-NAME"> in index.html (one copy per page; ids repeat otherwise) */
function art(name) { art.c = art.c || {}; if (!(name in art.c)) { var t = document.getElementById('tpl-' + name); art.c[name] = t ? t.innerHTML : ''; } return art.c[name]; }
/* State scene (illustration/house): decorative next to a heading that says the same thing */
/* v3: state art is the speech-bubble device, not mascots. 'generating' shows typing dots (static under reduced motion). */
function scene(name, cls) {
  var inner = name === 'generating' ? '<span class="typing"><i></i><i></i><i></i></span>' : name === 'order-confirmed' ? icon('tick') : '';
  if (!inner) return '';
  return '<span class="scene-bubble' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + art('bubble') + '<span class="scene-bubble__in">' + inner + '</span></span>';
}
function announce(msg) { var l = $('#live'); l.textContent = ''; clearTimeout(announce.t); announce.t = setTimeout(function () { l.textContent = msg; }, 60); }
function toast(msg, kind) {
  var t = $('#toast'); var k = kind || 'info';
  t.innerHTML = '<div class="notice notice--' + k + '"><span class="notice__icon">' + icon(k === 'success' ? 'tick' : 'info') + '</span><div class="notice__body"><p>' + esc(msg) + '</p></div></div>';
  clearTimeout(toast.t); toast.t = setTimeout(function () { t.innerHTML = ''; }, 5000);
}
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function ymd(o) { return o.y * 10000 + o.m * 100 + o.d; }
function fmtDate(o) { var dt = new Date(Date.UTC(o.y, o.m - 1, o.d)); return DAYS[dt.getUTCDay()] + ' ' + o.d + ' ' + MONTHS[o.m - 1]; }
function addWorkingDays(o, n) {
  var dt = new Date(Date.UTC(o.y, o.m - 1, o.d));
  while (n > 0) { dt.setUTCDate(dt.getUTCDate() + 1); var w = dt.getUTCDay(); if (w !== 0 && w !== 6) n--; }
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}
var IS_PEAK = (function (md) { return md >= CONFIG.peak.from && md <= CONFIG.peak.to; })(CONFIG.today.m * 100 + CONFIG.today.d);
var ARRIVES = addWorkingDays(CONFIG.today, CONFIG.workingDays + (IS_PEAK ? CONFIG.peak.extraDays : 0));   // Fri 26 Feb 2027
var ARRIVES_TXT = fmtDate(ARRIVES);
function colourHex(n) { for (var i = 0; i < CONFIG.colours.length; i++) if (CONFIG.colours[i].name === n) return CONFIG.colours[i].hex; return '#FFFFFF'; }
function prodOf(k) { return CONFIG.products[k] || CONFIG.products.tee; }
function priceOf(b) { return prodOf(b.product).price * b.qty; }
function itemTitle(b) { var pr = prodOf(b.product); return 'Your design on a ' + b.colour + ' ' + pr.noun + (pr.chest ? ', ' + placementText(b.placement) : '') + (pr.sizes ? ', size ' + b.size : '') + capLabel(b.cap); }
function basketTotal() { return state.basket.reduce(function (a, b) { return a + priceOf(b); }, 0); }
function basketCount() { return state.basket.reduce(function (a, b) { return a + b.qty; }, 0); }
function triesText() { var n = state.tries.left; return n === 1 ? '1 free try left' : n + ' free tries left · each try makes 3 designs'; }
function sentenceCase(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

/* Fake AI helpers */
function matchSubject(text) {
  var t = String(text).toLowerCase();
  var order = ['cake', 'shortcut', 'fork', 'dog', 'friends', 'bouquet'];
  for (var i = 0; i < order.length; i++) {
    var list = CONFIG.subjectKeywords[order[i]];
    for (var j = 0; j < list.length; j++) if (new RegExp('(^|[^a-z])' + list[j] + '($|[^a-z])').test(t)) return order[i];
  }
  return 'seaside';
}
function detectMod(text) {
  var t = String(text).toLowerCase();
  var order = ['hate', 'nsfw', 'person', 'character', 'logo'];
  for (var i = 0; i < order.length; i++) {
    var list = CONFIG.moderation[order[i]];
    for (var j = 0; j < list.length; j++) {
      var re = new RegExp('(^|[^a-z0-9])' + list[j].replace(/[-.]/g, '\\$&') + '($|[^a-z0-9])');
      if (re.test(t)) return order[i];
    }
  }
  return null;
}
function reviewFlag(text) {
  var t = String(text || '').toLowerCase(), hit = CONFIG.review.filter(function (w) { return new RegExp('(^|[^a-z0-9])' + w.replace(/[-.]/g, '\\$&') + '($|[^a-z0-9])').test(t); });
  return hit.length ? hit : null;
}
function styleInfo(k) { return CONFIG.styles[k] || CONFIG.photoStyles[k] || (typeof AI_STYLES !== 'undefined' && AI_STYLES[k]) || CONFIG.styles.cartoon; }
function designSrc(style, subject, variant) { if (!CONFIG.styles[style]) style = 'cartoon'; return 'assets/designs/' + style + '-' + subject + (variant > 1 ? '-' + variant : '') + '.svg'; }
/* Missing file fallback: -2/-3 -> base; missing friends -> seaside. Never breaks. */
document.addEventListener('error', function (e) {
  var t = e.target;
  if (!t || t.tagName !== 'IMG') return;
  var n = +(t.dataset.fb || 0); if (n > 2) return; t.dataset.fb = n + 1;
  var src = t.getAttribute('src') || '', next = null, m;
  if ((m = src.match(/^(.*-(?:dog|bouquet|seaside|friends))-[23]\.svg$/))) next = m[1] + '.svg';
  else if ((m = src.match(/^(.*)-friends\.svg$/))) next = m[1] + '-seaside.svg';
  if (next) t.src = next;
}, true);

function makeSet(input) {
  var id = state.nextSetId++, rot = (id - 1) % 3;
  var designs = [0, 1, 2].map(function (i) { var v = ((i + rot) % 3) + 1; return { src: input.photoId ? 'photo:' + input.photoId + ':' + input.style + ':' + v : (CONFIG.styles[input.style] ? designSrc(input.style, input.subject, v) : 'art:' + input.subject + ':' + input.style + ':' + v) }; });
  return { id: id, input: input, designs: designs };
}
function designAlt(set, i, earlier) {
  var sname = (set.input.ai && AI_STYLES[set.input.style] ? AI_STYLES[set.input.style] : styleInfo(set.input.style)).name;
  if (set.input.ai) return (earlier ? 'Earlier design' : 'Design') + (set.input.source === 'photo' ? ' drawn from your photo' : ' drawn from your description "' + set.input.text.slice(0, 60) + '"') + ', ' + sname + ' look, option ' + (i + 1) + ' of ' + set.designs.length;
  if (set.input.asis) return (earlier ? 'Earlier design: ' : '') + 'your photo, printed as is';
  if (set.input.photoId) return (earlier ? 'Earlier design' : 'Design') + ' drawn from your photo, ' + sname + ' look, option ' + (i + 1) + ' of 3';
  if (set.input.source === 'photo') return (earlier ? 'Earlier sample design: ' : 'Sample design: ') + sentenceCase(sname) + ' ' + CONFIG.subjects[set.input.subject].replace(/^a /, '') + ', option ' + (i + 1) + ' of 3';
  var lead = earlier ? 'Earlier ' + sentenceCase(sname) : sname;
  return lead + ' design of ' + CONFIG.subjects[set.input.subject] + ', option ' + (i + 1) + ' of 3';
}
function findSet(id) { for (var i = 0; i < state.sets.length; i++) if (state.sets[i].id === id) return state.sets[i]; return null; }
function getSelected() {
  if (!state.selected) return null;
  var s = findSet(state.selected.setId); if (!s) return null;
  return { set: s, i: state.selected.i, src: s.designs[state.selected.i].src, alt: designAlt(s, state.selected.i), style: s.input.style };
}
function currentInput() {
  var p = state.mode === 'photo';
  var pid = p && state.photo && state.photo.pid && photoData(state.photo.pid) ? state.photo.pid : null;
  return { source: state.mode, text: p ? '' : state.idea.trim(), style: state.style, subject: pid ? 'photo' : (p ? 'dog' : matchSubject(state.idea)), photoId: pid, thumb: p && state.photo ? state.photo.thumb : null };
}
function canCreate() { return state.mode === 'photo' ? !!(state.photo && state.photo.status !== 'failed' && !state.photo.blocked) : state.idea.trim().length >= 3; }
function summaryHtml(input) {
  var st = '<strong>' + esc((input.ai && AI_STYLES[input.style] ? AI_STYLES[input.style] : styleInfo(input.style)).name) + '</strong>';
  if (input.source === 'photo') {
    var th = input.thumb ? '<img class="input-summary__thumb" src="' + input.thumb + '" alt="">' : '<span class="input-summary__thumb input-summary__thumb--ph">' + icon('photo') + '</span>';
    return '<div class="input-summary">' + th + '<p><span class="t-muted">Your photo</span> · ' + st + '</p></div>';
  }
  var t = input.text, short = t.length > 40 ? t.slice(0, 40) + '…' : t;
  return '<div class="input-summary"><p><span class="t-muted">Your description: "' + esc(short) + '"</span> · ' + st + '</p></div>';
}

/* =====================================================================
   Real drawing from a prompt: Claude writes 3 SVG prints (artifact `sample` capability).
   Falls back to the sample-drawing flow when this view can't reach Claude.
   ===================================================================== */
var AI = null;   // the sample function, or null
var LIVE = CONFIG.live;
/* Calls to our own server. Errors come back as { code, message } */
function api(path, body, opts) {
  var isBlob = typeof Blob !== 'undefined' && body instanceof Blob;
  return fetch(path, { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', signal: opts && opts.signal,
    headers: body === undefined ? {} : { 'content-type': isBlob ? body.type : 'application/json' }, body: body === undefined ? undefined : (isBlob ? body : JSON.stringify(body)) })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.message || 'HTTP ' + r.status); e.code = j.code || (r.status >= 500 ? 'upstream_error' : 'browser_error'); e.status = r.status; e.data = j; throw e; } return j; }); },
      function (e) { if (e && e.name === 'AbortError') throw e; var x = new Error('No connection'); x.code = 'offline'; throw x; });
}
function syncTries() {
  if (!LIVE) return Promise.resolve();
  return api('/api/tries').then(function (t) { state.tries.left = t.left; state.tries.unlocked = t.unlocked; save(); if (cur === 'create') refreshAction(); }, function () { /* keep the local count */ });
}
if (LIVE) { AI = function () { return Promise.reject({ code: 'upstream_error' }); }; AI.limits = function () { return Promise.resolve({ images: true }); }; }
else try { if (window.claude && window.claude.use) window.claude.use('sample').then(function (s) { AI = s || null; if (cur === 'create') { refreshAction(); var n = $('#ai-note'); if (n) n.innerHTML = aiNote(); var sr = $('#style-region'); if (sr) sr.innerHTML = tplStylePicker(); var ss = $('#style-step'); if (ss) ss.hidden = !AI && state.mode === 'photo'; } }, function () { AI = null; }); } catch (e) { AI = null; }
function aiNote() {
  if (LIVE) return icon('info', true) + '<span>We draw 3 versions in this style with AI (Claude). It takes about a minute.</span>';
  return AI ? icon('tick', true) + '<span>Live: Claude draws 3 designs in this style.</span>'
    : icon('info', true) + '<span>Live drawing works when this page is open in Claude. Here you\'ll see sample designs.</span>';
}
/* Drawing styles for the prompt path. Each brief describes a TECHNIQUE (line, colour, light, texture), never a named artist or work.
   Grain, the sticker edge and off-register ink are added afterwards by finish.js, so briefs tell Claude not to draw them. */
var AI_STYLES = {
  boldline: { name: 'Bold line', desc: 'One heavy black line', lightOnly: true, examples: ['examples/boldline-1.svg', 'examples/boldline-2.svg', 'examples/boldline-3.svg'],
    brief: 'Bold line caricature in the house style shown in the examples. One black ink only (#141414), nothing else. Every line the same heavy weight: stroke-width 9 to 11, round caps and joins, no thin lines. Reduce the subject to a few confident contour lines and exaggerate its most recognisable features (big hair, big nose, big grin, the pose). Hair, dark clothing and deep shadows are solid black filled shapes; everything else stays empty: no grey, no colour, no fills on skin. Faces: head contour, thick brows, small solid eyes, one nose contour, one mouth line. Iconic and badge-like, readable at 3 cm. Lines can be strokes or filled shapes that swell and taper, like the examples: long elegant face contours, brows as sweeping solid shapes, a narrow chin, ears as simple loops, a few angular creases.' },
  flatcolour: { name: 'Flat caricature', desc: 'Flat colour, hard light',
    brief: 'Flat-colour caricature. Flat vector fills only, no gradients. No outlines around shapes; only thin dark detail lines (stroke-width 2 to 4) for eyes, brows, creases and hair strands. Light comes hard from one side: give every main shape a lit tone and a shadow tone of the same hue, drawn as a separate shadow shape over one side. 4 to 6 warm, saturated colours. Exaggerated proportions (big head, small body), expressive face. Put one simple coloured shape behind the subject (circle, slanted rectangle or burst) so the print has a clear edge.' },
  sticker: { name: 'Sticker', desc: 'Chunky outline, confetti',
    brief: 'Sticker cartoon. A chunky dark navy outline (#1D1D2B, stroke-width 7 to 9) around every shape, bright flat fills, small white highlight marks, a little texture from short hatch strokes inside the darker shapes. Energetic pose, big expressive face, comic-book energy. Scatter 6 to 10 small confetti pieces (rounded rectangles, ticks, dots) in blue, yellow, red and green around the subject without touching it. Do NOT draw a white border or a drop shadow: they are added automatically.' },
  riso: { name: 'Riso grain', desc: 'Inky hatching, two inks',
    brief: 'Risograph ink drawing. Two inks only: deep purple #3A1E63 for all line work and solid darks, pale pink #FFB3D6 for fills. Hand-drawn feel: slightly wobbly lines (stroke-width 3 to 5), cross-hatching and short parallel hatch strokes for shading and texture on hair, clothes and skin, small sweat or motion marks. Characterful and a bit grotesque, gig-poster energy. Do NOT draw offsets, grain or noise: the off-register print and grain are added automatically.' },
  poster: { name: 'Poster', desc: 'Three colours, carved light',
    brief: 'Limited-palette poster. Exactly 3 colours: near-black #1A0A0A, red #D7262F and cream #FFF1D6. Elegant and graphic. Build the subject from large flat silhouette shapes and let light carve the form: one bold cream shape where light hits (half a face, a cheek, a shoulder), the rest falls into black or red, with edges made by the colour change, never by outlines. Add one area of fine geometric pattern (stripes, chevrons, concentric rings) on clothing or an object. Contain it all in a simple red rectangle or circle.' },
  stencil: { name: 'Stencil', desc: 'One ink, spray-cut', lightOnly: true,
    brief: 'Spray-paint stencil. One ink only: black #111111. High contrast, no greys: reduce the subject to hard-edged black shapes and empty space, as if cut from card with a craft knife. Shadows are solid black masses, lights are empty; leave small bridges so no island of card would fall out. Strong poster attitude, front or three-quarter view. Optionally frame it in a thick rectangle. Do NOT draw texture or drips: the spray grain is added automatically.' }
,
  popink: { name: 'Pop ink', desc: 'Ink portrait, neon patches', lightOnly: true,
    brief: 'Pop ink portrait. A black ink drawing (#141414): confident contour lines (stroke-width 3 to 5) plus hatching (stroke-width 1.2 to 2, grouped into a few compound paths rather than one path per stroke) for wrinkles, hair strands and shadow, like a pen caricature. Over the drawing, bold flat neon colour patches that do not follow the lines exactly: hot pink #FF4FA3 across part of the face, cyan #2EC4F1 across another part, used at fill-opacity .85 with the ink drawn on top. One area filled with a simple repeating pattern (a cyan grid, stripes or tiles) on the face, hair or clothing. Slightly exaggerated, characterful features. No background.' }
};
var AI_TAKES = ['the most direct, iconic version of the idea', 'a funnier, more exaggerated version with a stronger pose', 'a tighter crop that fills the frame, with one surprising detail'];
/* What to draw from a photo, by who's in it (optional, picked on the upload step) */
var WHO = [['person', 'A person'], ['people', 'A group'], ['pet', 'A pet'], ['personpet', 'Person and pet'], ['drawing', 'A kid\'s drawing']];
function photoBrief(who) {
  if (who === 'drawing') return 'What to draw: the attached photo shows a child\'s drawing on paper. Redraw that drawing faithfully as clean artwork: keep the child\'s own shapes, wobbly lines, odd proportions, colours and every character in it. Don\'t improve, correct or reinterpret it, and leave out the paper, shadows and background.\n\n';
  var subj = { person: 'the person in the attached photo', people: 'everyone in the attached photo, as a group', pet: 'the pet in the attached photo: keep its breed, markings, ear shape, eye colour and expression', personpet: 'the person and the pet in the attached photo, together' }[who] || 'the main subject of the attached photo (a person, a pet, a group or a moment)';
  return 'What to draw: ' + subj + '. Keep what makes them recognisable: face shape, hair, glasses, beard, clothes, pose and colours. Leave out the background unless it is part of the story.\n\n';
}
function aiPrompt(input, i, examples) {
  var st = AI_STYLES[input.style] || AI_STYLES.flatcolour;
  var exText = examples && examples.length ? 'Examples of the house style (finished SVGs by our illustrator). Match their line quality, proportions and level of simplification closely, but draw the new subject, not these people:\n' + examples.map(function (e, k) { return '<example ' + (k + 1) + '>\n' + e + '\n</example>'; }).join('\n') + '\n\n' : '';
  return exText + 'You are a professional illustrator drawing a print for a custom T-shirt. Draw it as clean, hand-authored SVG: carefully shaped paths with smooth curves (use C and Q commands, not jagged polygons), deliberate composition, nothing generic or clip-art-like.\n\n' +
    (input.source === 'photo' ? photoBrief(input.who) : 'What to draw: "' + input.text + '"\n\n') +
    'Style (follow it exactly):\n' + st.brief + '\n\n' +
    'Take: ' + AI_TAKES[i % 3] + '.\n\n' +
    'Rules:\n- Reply with ONE complete SVG and nothing else: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">...</svg>\n' +
    '- Transparent background unless the style asks for a shape behind the subject. The artwork fills about 85% of the canvas, centred.\n' +
    '- Bold shapes that read from across a room, with enough detail up close (40 to 120 paths is typical).\n' +
    '- No words, letters or numbers in the drawing' + (input.capText ? ' (a caption is added separately)' : ' unless the description explicitly asks for writing') + '.\n' +
    '- Only basic SVG shapes, paths, groups and gradients. No <image>, <script>, <foreignObject>, <text>, external links or CSS.\n' +
    '- Keep it under 16 KB, and always finish with </svg>.';
}
function cleanSvg(text, style) {
  var t = String(text || ''), at = t.search(/<svg[\s>]/i); if (at < 0) return null;
  t = t.slice(at); var end = t.toLowerCase().lastIndexOf('</svg>'); if (end > -1) t = t.slice(0, end + 6);
  var doc = new DOMParser().parseFromString(t, 'image/svg+xml'), svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) {
    svg = new DOMParser().parseFromString('<!doctype html><body>' + t, 'text/html').querySelector('svg');   // cut-off or slightly broken reply: let the HTML parser close it
    if (!svg || svg.querySelectorAll('path,circle,ellipse,rect,polygon,polyline,line').length < 3) return null;
  }
  Array.prototype.slice.call(svg.querySelectorAll('script,foreignObject,image,iframe,style,a,text')).forEach(function (n) { n.remove(); });
  Array.prototype.slice.call(svg.querySelectorAll('*')).concat([svg]).forEach(function (n) {
    Array.prototype.slice.call(n.attributes).forEach(function (a) {
      var k = a.name.toLowerCase(), v = a.value;
      if (k.indexOf('on') === 0 || ((k === 'href' || k === 'xlink:href') && v.charAt(0) !== '#') || /url\(\s*['"]?(?!#)/i.test(v)) n.removeAttribute(a.name);
    });
  });
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 400 400');
  svg.setAttribute('width', '800'); svg.setAttribute('height', '800');
  var out = new XMLSerializer().serializeToString(svg);
  if (window.finishSvg) out = window.finishSvg(out, style);   // print finishing: grain, sticker edge, off-register ink
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out);
}
function aiErrCopy(code) {
  return { images_unavailable: 'This view can\'t send photos to Claude. Reload the page and allow photos when asked, or describe the picture instead.',
    image_rejected: 'Claude couldn\'t open that photo. Try a JPG or PNG, or a different photo.',
    photo_missing: 'Your photo is no longer in this tab. Upload it again.',
    photo_unreadable: 'We couldn\'t read your photo. Upload it again, or try a different one.',
    cut_short: 'The drawings came back unfinished. Try again, or pick a simpler style like Bold line or Stencil.',
    bad_svg: 'The drawings came back in a form we couldn\'t print. Try again, it usually works the second time.',
    upstream_error: 'Claude didn\'t answer this time. Try again in a moment.',
    not_granted: 'Drawing needs your OK to use Claude. Reload the page and allow it when asked, or upload an image instead.',
    rate_limited: 'Claude is busy or you\'ve hit a usage limit. Wait a minute, then try again.',
    refused: 'Claude wouldn\'t draw that one. Try describing it another way.',
    sampling_disabled: 'Claude isn\'t available on this account, so live drawing is off.',
    offline: 'We couldn\'t reach the shop. Check your connection and try again.',
    try_expired: 'That took too long. Try again.',
    no_tries: 'You\'ve used all your tries. You can still order any design you\'ve made.',
    ip_limit: 'Lots of designs have been drawn from this connection today. Try again tomorrow.',
    busy: 'We\'re very busy right now. Try again in a little while.' }[code] || 'We couldn\'t draw your designs. Your description or photo is saved and this didn\'t use a try.';
}
function startAiGen(input) {
  cancelGen();
  var ctl = new AbortController();
  var g = T.gen = { status: 'generating', ai: true, input: input, sig: 'ai', timers: [], ctl: ctl, results: [null, null, null], done: 0 };
  announce('Drawing 3 designs.');
  var st = AI_STYLES[input.style] || {};
  if (LIVE) return startLiveGen(g, input, ctl);
  var ex = Promise.all((st.examples || []).map(function (u) { return fetch(u).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }); }));
  var pic = input.photoId ? photoBlob(input.photoId) : Promise.resolve(null);
  var prep = Promise.all([ex, pic]);
  [0, 1, 2].forEach(function (i) {
    prep.then(function (v) {
      if (T.gen !== g) return Promise.reject({ code: 'cancelled' });
      var opts = { signal: ctl.signal, cache: false, modelTier: 'complex' }; if (v[1]) opts.images = [v[1]];
      var ask = function (retry) {
        return AI(aiPrompt(input, i, v[0].filter(Boolean)) + (retry ? '\n- Your last attempt was too long and came back unfinished. Use fewer, simpler paths (under 60) and finish with </svg>.' : ''), opts)
          .then(function (r) { return (!cleanSvg(r.text, input.style) && !retry && T.gen === g) ? ask(true) : r; });   // one automatic retry for an unusable drawing
      };
      return ask(false);
    }).then(function (r) {
      if (T.gen !== g) return;
      g.results[i] = cleanSvg(r.text, input.style) || false;
      if (!g.results[i]) { var why = r.truncated ? 'cut_short' : 'bad_svg'; g.errCode = g.errCode || why; console.warn('[drawing ' + (i + 1) + '] ' + why, { length: (r.text || '').length, start: String(r.text || '').slice(0, 160) }); }
    }, function (e) {
      if (T.gen !== g) return;
      g.results[i] = false; if (!e || e.code !== 'cancelled') { g.errCode = g.errCode || (e && e.code) || 'browser_error'; g.errMsg = g.errMsg || String(e && (e.message || e) || 'unknown'); console.warn('[drawing ' + (i + 1) + ']', e); }
    }).then(function () {
      if (T.gen !== g) return;
      g.done++; paintAiCard(g, i);
      if (g.done < 3) return;
      var ok = g.results.filter(Boolean);
      if (!ok.length) { g.status = 'error'; if (cur === 'designs') render({ keepScroll: true, focus: '#gen-error' }); return; }
      state.tries.left = Math.max(0, state.tries.left - 1);
      state.sets.unshift({ id: state.nextSetId++, input: input, designs: ok.map(function (s) { return { src: s }; }) });
      state.selected = { setId: state.sets[0].id, i: 0 }; T.gen = null; save();
      if (cur === 'designs') { render({ keepScroll: true, focus: 'h1' }); announce(ok.length + ' designs ready'); }
    });
  });
}
/* LIVE: start a try on the server (checks tries and limits), then ask for the 3 drawings in parallel */
function startLiveGen(g, input, ctl) {
  var photo = input.photoId ? photoData(input.photoId) : null;
  var tryP = api('/api/try', {}, { signal: ctl.signal });
  var finish = function () {
    if (T.gen !== g) return;
    var ok = g.results.filter(Boolean);
    if (!ok.length) { g.status = 'error'; syncTries(); if (cur === 'designs') render({ keepScroll: true, focus: '#gen-error' }); return; }
    state.tries.left = Math.max(0, state.tries.left - 1);
    state.sets.unshift({ id: state.nextSetId++, input: input, designs: ok.map(function (s) { return { src: s }; }) });
    state.selected = { setId: state.sets[0].id, i: 0 }; T.gen = null; save(); syncTries();
    if (cur === 'designs') { render({ keepScroll: true, focus: 'h1' }); announce(ok.length + ' designs ready'); }
  };
  if (input.photoId && !photo) { g.results = [false, false, false]; g.done = 3; g.errCode = 'photo_missing'; return finish(); }
  [0, 1, 2].forEach(function (i) {
    var ask = function (t, retry) {
      return api('/api/draw', { tryId: t.tryId, take: i, retry: retry, input: { source: input.source, text: input.text, style: input.style, who: input.who || '', hasCaption: !!input.capText }, photo: photo || undefined }, { signal: ctl.signal })
        .then(function (r) { return (!cleanSvg(r.text, input.style) && !retry && T.gen === g) ? ask(t, true) : r; });
    };
    tryP.then(function (t) { if (T.gen !== g) throw { code: 'cancelled' }; return ask(t, false); }).then(function (r) {
      if (T.gen !== g) return;
      g.results[i] = cleanSvg(r.text, input.style) || false;
      if (!g.results[i]) g.errCode = g.errCode || (r.truncated ? 'cut_short' : 'bad_svg');
    }, function (e) {
      if (T.gen !== g) return;
      g.results[i] = false;
      if (!e || (e.code !== 'cancelled' && e.name !== 'AbortError')) { g.errCode = g.errCode || (e && e.code) || 'browser_error'; g.errMsg = g.errMsg || (e && e.message) || ''; }
    }).then(function () { if (T.gen !== g) return; g.done++; paintAiCard(g, i); if (g.done === 3) finish(); });
  });
}
function paintAiCard(g, i) {
  if (cur !== 'designs') return;
  var c = $('#gen-card-' + i); if (!c) return;
  var r = g.results[i];
  c.innerHTML = r ? '<img class="option__thumb" src="' + r + '" alt="">' : '<span class="option__thumb gen-card__fail">' + (r === false ? 'Couldn\'t draw this one' : '') + '</span>';
  c.classList.toggle('is-done', !!r);
  var p = $('#gen-count'); if (p) p.textContent = g.done + ' of 3 drawn';
}

/* Shirt art (DS .shirt-art) */
var DARK_TEES = ['Black', 'Navy'];
function printSrc(src, colour) {   /* v3 story art ships a light-ink version for dark tees */
  return DARK_TEES.indexOf(colour) > -1 && /-(shortcut|fork|cake)(-[23])?\.svg$/.test(src) ? src.replace(/\.svg$/, '-dark.svg') : src;
}
/* Real photo -> print design, in the browser (stand-in for the AI step).
   The customer's own photo is cropped and redrawn with canvas filters in each of the four looks.
   Photo designs use src keys like "photo:<pid>:<style>:<variant>"; <img data-psrc> gets the rendered PNG.
   Source photos (720px JPEG) live in sessionStorage under htbt-photo-<pid>, apart from the main state. */
var PHOTO_KEY = 'htbt-photo3-', PHOTO_MEM = {}, PHOTO_IMG = {}, ART_CACHE = {}, ART_PENDING = {};
var BLANK_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function storePhoto(dataUrl) {
  if (!dataUrl) return null;
  var pid = 'p' + Date.now().toString(36);
  PHOTO_MEM[pid] = dataUrl;
  prunePhotos(pid);
  try { sessionStorage.setItem(PHOTO_KEY + pid, dataUrl); } catch (e) { /* memory only */ }
  return pid;
}
function photoData(pid) {
  if (!pid) return null;
  if (PHOTO_MEM[pid]) return PHOTO_MEM[pid];
  try { var d = sessionStorage.getItem(PHOTO_KEY + pid); if (d) PHOTO_MEM[pid] = d; return d; } catch (e) { return null; }
}
function prunePhotos(keep) {   /* sessionStorage is ~5 MB: drop photos no design, bag item or order still uses */
  try {
    var used = JSON.stringify([state.sets, state.basket, state.order]);
    for (var i = sessionStorage.length - 1; i >= 0; i--) {
      var k = sessionStorage.key(i);
      if (k && k.indexOf(PHOTO_KEY) === 0) { var id = k.slice(PHOTO_KEY.length); if (id !== keep && used.indexOf('photo:' + id + ':') < 0) sessionStorage.removeItem(k); }
    }
  } catch (e) { /* ignore */ }
}
/* Photo data URL -> Blob without fetch() (the artifact viewer's security policy can block fetching data: URLs) */
function photoBlob(pid) {
  return new Promise(function (res, rej) {
    try {
      var d = photoData(pid); if (!d) return rej({ code: 'photo_missing', message: 'The photo is no longer in this tab.' });
      var parts = d.split(','), mime = (parts[0].match(/data:([^;]+)/) || [])[1] || 'image/jpeg', bin = atob(parts[1]), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      res(new Blob([arr], { type: mime }));
    } catch (e) { rej({ code: 'photo_unreadable', message: String(e && e.message || e) }); }
  });
}
function isPhotoSrc(src) { return /^(photo|art):/.test(src || ''); }
function artKey(src, colour) { return src + (DARK_TEES.indexOf(colour) > -1 ? ':d' : ''); }
function artSrc(src, colour) {
  if (!isPhotoSrc(src)) return 'src="' + printSrc(src, colour) + '"';
  var k = artKey(src, colour);
  return 'src="' + (ART_CACHE[k] || BLANK_IMG) + '" data-psrc="' + k + '"';
}
function setArtSrc(img, src, colour) {
  if (!isPhotoSrc(src)) { img.removeAttribute('data-psrc'); img.src = printSrc(src, colour); return; }
  var k = artKey(src, colour); img.setAttribute('data-psrc', k); img.src = ART_CACHE[k] || BLANK_IMG; hydrateArt();
}
function hydrateArt() {
  Array.prototype.forEach.call(document.querySelectorAll('img[data-psrc]'), function (im) {
    var k = im.getAttribute('data-psrc');
    if (ART_CACHE[k]) { if (im.getAttribute('src') !== ART_CACHE[k]) im.src = ART_CACHE[k]; }
    else renderArt(k);
  });
}
function loadPhoto(pid) {
  if (!PHOTO_IMG[pid]) PHOTO_IMG[pid] = new Promise(function (res, rej) {
    var d = photoData(pid); if (!d) return rej(new Error('gone'));
    var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = d;
  });
  return PHOTO_IMG[pid];
}
function loadSample(subject, v) {   /* story mode: the sample drawing for this subject, as an image the filters can read */
  var key = subject + ':' + v;
  if (!PHOTO_IMG[key]) PHOTO_IMG[key] = fetch(designSrc('cartoon', subject, v)).then(function (r) { return r.ok ? r : fetch(designSrc('cartoon', subject, 1)); })
    .then(function (r) { return r.text(); }).then(function (t) {
      return new Promise(function (res, rej) {
        var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej;
        im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t.replace('<svg ', '<svg width="800" height="800" '));
      });
    });
  return PHOTO_IMG[key];
}
function renderArt(k) {
  if (ART_PENDING[k]) return; ART_PENDING[k] = true;
  var m = k.split(':'), pid = m[1], style = m[2], v = +m[3] || 1, dark = m[4] === 'd';
  (m[0] === 'art' ? loadSample(pid, v) : loadPhoto(pid)).then(function (img) {
    setTimeout(function () {   // let the page paint first
      try { ART_CACHE[k] = m[0] === 'art' ? drawOnLines(img, style, v, dark) : drawArt(img, style, v, dark); } catch (e) { ART_CACHE[k] = designSrc(style, 'dog', v); }
      delete ART_PENDING[k]; hydrateArt();
    }, 0);
  }, function () { ART_CACHE[k] = designSrc(style, 'dog', v); delete ART_PENDING[k]; hydrateArt(); });   // photo gone (new tab): sample art
}
if (window.MutationObserver) new MutationObserver(hydrateArt).observe(document.documentElement, { childList: true, subtree: true });

/* --- drawing --- */
var ART_N = 600;
function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function cropPhoto(img, zoom, blur) {
  var c = document.createElement('canvas'); c.width = c.height = ART_N; var x = c.getContext('2d');
  var w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h) / zoom;
  var sx = (w - side) / 2, sy = (h - side) * (h > w ? 0.3 : 0.45);   // portrait photos: bias up, towards faces
  if (zoom > 1 && h <= w) sy = (h - side) * 0.35;
  x.fillStyle = '#fff'; x.fillRect(0, 0, ART_N, ART_N);
  if (blur) x.filter = 'blur(' + blur + 'px)';
  x.drawImage(img, sx, sy, side, side, 0, 0, ART_N, ART_N);
  return x.getImageData(0, 0, ART_N, ART_N);
}
function lumOf(d) {   /* luminance 0..1, contrast-stretched to the 2nd-98th percentile */
  var n = d.width * d.height, p = d.data, L = new Float32Array(n), hist = new Uint32Array(256), i;
  for (i = 0; i < n; i++) { var l = 0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2]; L[i] = l / 255; hist[l | 0]++; }
  var acc = 0, lo = 0, hi = 255;
  for (lo = 0; lo < 255; lo++) { acc += hist[lo]; if (acc > n * 0.02) break; }
  acc = 0; for (hi = 255; hi > 0; hi--) { acc += hist[hi]; if (acc > n * 0.02) break; }
  var a = lo / 255, b = Math.max(a + 0.08, hi / 255);
  for (i = 0; i < n; i++) L[i] = Math.min(1, Math.max(0, (L[i] - a) / (b - a)));
  return L;
}
function edgesOf(L) {   /* Sobel magnitude, 0..~1 */
  var N = ART_N, E = new Float32Array(N * N);
  for (var y = 1; y < N - 1; y++) for (var x = 1; x < N - 1; x++) {
    var i = y * N + x;
    var gx = -L[i - N - 1] - 2 * L[i - 1] - L[i + N - 1] + L[i - N + 1] + 2 * L[i + 1] + L[i + N + 1];
    var gy = -L[i - N - 1] - 2 * L[i - N] - L[i - N + 1] + L[i + N - 1] + 2 * L[i + N] + L[i + N + 1];
    E[i] = Math.sqrt(gx * gx + gy * gy) / 4;
  }
  return E;
}
function smooth(e0, e1, x) { var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
function radial(x, y) { var dx = x - ART_N / 2, dy = y - ART_N / 2; return { d: Math.sqrt(dx * dx + dy * dy) / ART_N, a: Math.atan2(dy, dx) }; }
function out(img) { var c = document.createElement('canvas'); c.width = c.height = ART_N; c.getContext('2d').putImageData(img, 0, 0); return c; }

function drawArt(img, style, v, dark) {
  var c = ({ cartoon: artTour, retro: artPoster, lineart: artLine, watercolour: artSketch, riso: artRiso, comic: artComic, cute: artCute, retro70: artRetro70, geometric: artGeometric, stencil: artStencil, woodcut: artWoodcut, original: artOriginal, duotone: artDuotone }[style] || artTour)(img, v, dark);
  return c.toDataURL('image/png');
}
/* Tour shirt: 4-tone posterised portrait in a round badge with an ink ring */
function artTour(img, v) {
  var pal = [['#171717', '#C2362B', '#F08A3C', '#FBE7C6'], ['#171717', '#3155EF', '#FF6EBD', '#FFFFFF'], ['#1B2A4A', '#2E7D6B', '#E9B949', '#FFF4DC']][v - 1].map(rgb);
  var src = cropPhoto(img, [1, 1.3, 1.12][v - 1], 2), L = lumOf(src), o = new ImageData(ART_N, ART_N), p = o.data;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    var i = y * ART_N + x, r = radial(x, y).d, col;
    if (r > 0.47) continue;
    if (r > 0.445) col = pal[0];
    else { var l = L[i]; col = pal[l < 0.27 ? 0 : l < 0.5 ? 1 : l < 0.74 ? 2 : 3]; }
    p[i * 4] = col[0]; p[i * 4 + 1] = col[1]; p[i * 4 + 2] = col[2]; p[i * 4 + 3] = 255;
  }
  return out(o);
}
/* Gig poster: halftone dots on a flat colour panel */
function artPoster(img, v) {
  var cfg = [{ panel: '#FF6EBD', ink: '#171717', cell: 12, inv: false }, { panel: '#F2C94C', ink: '#1B2A4A', cell: 10, inv: false }, { panel: '#3155EF', ink: '#FFFFFF', cell: 14, inv: true }][v - 1];
  var src = cropPhoto(img, [1.05, 1.25, 1][v - 1], 1), L = lumOf(src);
  var c = document.createElement('canvas'); c.width = c.height = ART_N; var x = c.getContext('2d');
  var m = 34, r = 36, w = ART_N - 2 * m;
  x.beginPath(); x.moveTo(m + r, m); x.arcTo(m + w, m, m + w, m + w, r); x.arcTo(m + w, m + w, m, m + w, r); x.arcTo(m, m + w, m, m, r); x.arcTo(m, m, m + w, m, r); x.closePath();
  x.fillStyle = cfg.panel; x.fill(); x.save(); x.clip(); x.fillStyle = cfg.ink;
  var s = cfg.cell;
  for (var yy = m; yy < m + w; yy += s) for (var xx = m + ((yy / s) % 2 ? s / 2 : 0); xx < m + w; xx += s) {
    var cx = Math.min(ART_N - 1, Math.round(xx + s / 2)), cy = Math.min(ART_N - 1, Math.round(yy + s / 2)), l = L[cy * ART_N + cx];
    var k = cfg.inv ? l : 1 - l, rad = Math.sqrt(k) * s * 0.62;
    if (rad > 0.6) { x.beginPath(); x.arc(cx, cy, rad, 0, 6.2832); x.fill(); }
  }
  x.restore();
  return c;
}
/* --- story mode: restyle the sample line drawing (line art has no tones, so each style gets its own ground) --- */
function drawOnLines(img, style, v, dark) {
  var fitIn = { cute: 0.74, retro70: 0.74, geometric: 0.74, comic: 0.8, riso: 0.82, woodcut: 0.8 }[style] || 0.9;   // keep the drawing's lettering inside the shape
  var cv = document.createElement('canvas'); cv.width = cv.height = ART_N; var cx2 = cv.getContext('2d'), w = ART_N * fitIn, off = (ART_N - w) / 2;
  cx2.fillStyle = '#fff'; cx2.fillRect(0, 0, ART_N, ART_N); cx2.filter = 'blur(1.4px)'; cx2.drawImage(img, off, off, w, w);
  var A = lumOf(cx2.getImageData(0, 0, ART_N, ART_N)), N = ART_N, o = new ImageData(N, N), p = o.data, i, x, y;
  var thick = { cute: 0.86, comic: 0.86, woodcut: 0.8, stencil: 0.88 }[style] || 0.7;
  function ink(ii) { return smooth(thick, thick - 0.3, A[ii]); }
  function put(ii, c, a) { if (a <= 0) return; var a0 = p[ii * 4 + 3] / 255, na = a + a0 * (1 - a); for (var k = 0; k < 3; k++) p[ii * 4 + k] = na ? (c[k] * a + p[ii * 4 + k] * a0 * (1 - a)) / na : 0; p[ii * 4 + 3] = Math.round(na * 255); }
  var G = {
    cute: function () { var pal = [['#F7A8B8', '#3B2F4A'], ['#B9F3E4', '#2E3A59'], ['#FFD6A5', '#3D2C29']][v - 1].map(rgb);
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; var r = radial(x, y).d; put(i, pal[0], smooth(0.47, 0.462, r)); if (r > 0.44 && r < 0.47) put(i, pal[1], 1); put(i, pal[1], ink(i) * smooth(0.47, 0.44, r)); } },
    retro70: function () { var b = [['#F6C445', '#F29E4C', '#E8553E', '#C23B4E'], ['#FFE29A', '#FFB38A', '#FF7F7F', '#B56576'], ['#E9D8A6', '#EE9B00', '#CA6702', '#9B2226']][v - 1].map(rgb), k = rgb(['#3B1F0E', '#2B2D42', '#001219'][v - 1]);
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; var r = radial(x, y).d; if (r > 0.47) continue; var gap = y > N * 0.55 && (y % 26) < (y - N * 0.55) / (N * 0.45) * 16;
        if (!gap) put(i, b[Math.max(0, Math.min(3, Math.floor((y - N * 0.04) / (N * 0.23))))], smooth(0.47, 0.462, r)); put(i, k, ink(i)); } },
    comic: function () { var pal = [['#FFD84D', '#E8423F'], ['#7ED6E8', '#2E6FD8'], ['#FF8FB8', '#7A3FA0']][v - 1].map(rgb), k = rgb('#171717'), m = 36, cell = 12;
      for (y = m; y < N - m; y++) for (x = m; x < N - m; x++) { i = y * N + x; var bd = x < m + 10 || y < m + 10 || x >= N - m - 10 || y >= N - m - 10;
        var cx = (Math.floor(x / cell) + 0.5) * cell, cy = (Math.floor(y / cell) + 0.5) * cell; put(i, Math.hypot(x - cx, y - cy) < cell * 0.3 ? pal[1] : pal[0], 1); put(i, k, bd ? 1 : ink(i)); } },
    riso: function () { var c = [['#FF48B0', '#0078BF'], ['#FF6C2F', '#00838A'], ['#FFE800', '#765BA7']][v - 1].map(rgb);
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; var blk = roughSquare(x, y, 40, v); if (blk <= 0) continue; put(i, c[0], blk * (hash01(i, v) < 0.55 ? 1 : 0.7));
        var j = Math.min(N - 1, y + 5) * N + Math.min(N - 1, x + 7); put(i, c[1], ink(j) * blk * (hash01(i, 4) < 0.9 ? 1 : 0)); } },
    geometric: function () { var st = [['#1D3557', '#457B9D', '#E9C46A', '#F4A261', '#FFF3E0'], ['#2B193D', '#6C3483', '#F06292', '#FFD180', '#FFF8E1'], ['#0B3D2E', '#2A9D8F', '#8AB17D', '#E9C46A', '#FBF5E6']][v - 1].map(rgb), cell = 60;
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; var r = radial(x, y).d; if (r > 0.47) continue; var gx = Math.floor(x / cell), gy = Math.floor(y / cell), up = (x % cell) > (y % cell);
        var t = 0.45 + 0.5 * hash01(gy * 31 + gx * 7 + (up ? 3 : 0), v); put(i, gradMap(st, Math.min(1, t)), smooth(0.47, 0.462, r)); put(i, st[0], ink(i)); } },
    woodcut: function () { var k = rgb(dark ? '#F6F1E7' : ['#171717', '#B3261E', '#1B2A4A'][v - 1]);   /* linocut: a solid block with the drawing carved out */
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; var blk = roughSquare(x, y, 44, v * 3); if (blk <= 0) continue; var ph = (y + 6 * Math.sin(x / 31)) / 14, f = Math.abs(ph - Math.round(ph)) * 2;
        var carved = Math.max(ink(i), smooth(0.08, 0.02, f) * 0.9 * (hash01(Math.floor(y / 14) * 13 + Math.floor(x / 90), v) < 0.35 ? 1 : 0)); put(i, k, blk * (1 - carved)); } },
    stencil: function () { var k = rgb(dark ? '#F6F1E7' : ['#171717', '#C8102E', '#171717'][v - 1]), bg = rgb('#FF6EBD');
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; var r = radial(x, y).d; if (v === 3) put(i, bg, smooth(0.42, 0.38, r) * (hash01(i, 6) < smooth(0.46, 0.36, r) ? 1 : 0)); put(i, k, ink(i) * (hash01(i, 3) < 0.93 ? 1 : 0)); } }
  };
  (G[style] || G.cute)();
  return out(o).toDataURL('image/png');
}
/* --- popular tee styles --- */
function artCute(img, v) {   /* kawaii: soft pastel bands, rounded ink outline, round badge */
  var pal = [['#3B2F4A', '#F7A8B8', '#FFD6A5', '#FFF8F0'], ['#2E3A59', '#8EC5FF', '#B9F3E4', '#FFFFFF'], ['#3D2C29', '#FFB4A2', '#E5989B', '#FFF1E6']][v - 1].map(rgb);
  var z = [1, 1.2, 1.08][v - 1], L = lumOf(cropPhoto(img, z, 3.2)), I = xdog(img, z, 0.09), o = new ImageData(ART_N, ART_N), p = o.data;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    var i = y * ART_N + x, r = radial(x, y).d, col; if (r > 0.47) continue;
    if (r > 0.44) col = pal[0];
    else { var l = L[i]; col = pal[l < 0.22 ? 0 : l < 0.5 ? 1 : l < 0.76 ? 2 : 3]; var a = r > 0.44 ? 0 : I[i]; col = [col[0] * (1 - a) + pal[0][0] * a, col[1] * (1 - a) + pal[0][1] * a, col[2] * (1 - a) + pal[0][2] * a]; }
    p[i * 4] = col[0]; p[i * 4 + 1] = col[1]; p[i * 4 + 2] = col[2]; p[i * 4 + 3] = Math.round(255 * smooth(0.47, 0.462, r));
  }
  return out(o);
}
function artRetro70(img, v) {   /* dark silhouette over a striped sunset disc, stripes breaking up towards the bottom */
  var bands = [['#F6C445', '#F29E4C', '#E8553E', '#C23B4E'], ['#FFE29A', '#FFB38A', '#FF7F7F', '#B56576'], ['#E9D8A6', '#EE9B00', '#CA6702', '#9B2226']][v - 1].map(rgb);
  var ink = rgb(['#3B1F0E', '#2B2D42', '#001219'][v - 1]), z = [1, 1.2, 1.08][v - 1], L = lumOf(cropPhoto(img, z, 1.6)), t = pct(L, circleMask(0.46), 0.42);
  var o = new ImageData(ART_N, ART_N), p = o.data, top = ART_N * 0.04, h = ART_N * 0.92;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    var i = y * ART_N + x, r = radial(x, y).d; if (r > 0.46) continue;
    var col, a = 1;
    if (L[i] < t) col = ink;
    else {
      col = bands[Math.max(0, Math.min(3, Math.floor((y - top) / (h / 4))))];
      if (y > ART_N * 0.55 && (y % 26) < (y - ART_N * 0.55) / (ART_N * 0.45) * 16) a = 0;   // sunset stripes
    }
    a *= smooth(0.46, 0.452, r); if (a <= 0) continue;
    p[i * 4] = col[0]; p[i * 4 + 1] = col[1]; p[i * 4 + 2] = col[2]; p[i * 4 + 3] = Math.round(255 * a);
  }
  return out(o);
}
function artGeometric(img, v) {   /* low-poly: jittered triangle grid, each filled with the colour under it */
  var cell = [44, 34, 56][v - 1], z = [1, 1.2, 1.08][v - 1], src = cropPhoto(img, z, 2), s = src.data, L = lumOf(src);
  var stops = [['#1D3557', '#457B9D', '#E9C46A', '#F4A261', '#FFF3E0'], ['#2B193D', '#6C3483', '#F06292', '#FFD180', '#FFF8E1'], ['#0B3D2E', '#2A9D8F', '#8AB17D', '#E9C46A', '#FBF5E6']][v - 1].map(rgb);
  var sat = 0, n = 0, k;
  for (k = 0; k < L.length; k += 11) { var mx = Math.max(s[k * 4], s[k * 4 + 1], s[k * 4 + 2]), mn = Math.min(s[k * 4], s[k * 4 + 1], s[k * 4 + 2]); sat += mx ? (mx - mn) / mx : 0; n++; }
  var grey = sat / n < 0.12, N = Math.ceil(ART_N / cell) + 1, P = [];
  for (var j = 0; j <= N; j++) { P.push([]); for (var i = 0; i <= N; i++) { var edge = i === 0 || j === 0 || i === N || j === N, q = j * 97 + i; P[j].push([i * cell + (edge ? 0 : (hash01(q, 2) - 0.5) * cell * 0.7), j * cell + (edge ? 0 : (hash01(q, 7) - 0.5) * cell * 0.7)]); } }
  var c = document.createElement('canvas'); c.width = c.height = ART_N; var x = c.getContext('2d');
  x.beginPath(); x.arc(ART_N / 2, ART_N / 2, ART_N * 0.47, 0, 6.2832); x.clip();
  function colAt(px, py) {
    px = Math.max(0, Math.min(ART_N - 1, Math.round(px))); py = Math.max(0, Math.min(ART_N - 1, Math.round(py))); var ii = py * ART_N + px;
    if (grey) { var g = gradMap(stops, L[ii]); return g; }
    return [s[ii * 4], s[ii * 4 + 1], s[ii * 4 + 2]];
  }
  function tri(a, b, d, shade) {
    var cx = (a[0] + b[0] + d[0]) / 3, cy = (a[1] + b[1] + d[1]) / 3, c0 = colAt(cx, cy);
    var col = 'rgb(' + Math.round(Math.min(255, c0[0] * shade)) + ',' + Math.round(Math.min(255, c0[1] * shade)) + ',' + Math.round(Math.min(255, c0[2] * shade)) + ')';
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(d[0], d[1]); x.closePath(); x.fillStyle = col; x.strokeStyle = col; x.lineWidth = 1; x.fill(); x.stroke();
  }
  for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
    var a = P[j][i], b = P[j][i + 1], cc = P[j + 1][i + 1], d = P[j + 1][i];
    if ((i + j) % 2) { tri(a, b, cc, 1.06); tri(a, cc, d, 0.94); } else { tri(a, b, d, 1.04); tri(b, cc, d, 0.96); }
  }
  return c;
}
/* --- photo looks: the picture itself --- */
function softRect(x, y, m, r) {   /* rounded square with a feathered edge */
  var dx = Math.max(m + r - x, 0, x - (ART_N - m - r)), dy = Math.max(m + r - y, 0, y - (ART_N - m - r));
  return smooth(r + 2, r - 14, Math.sqrt(dx * dx + dy * dy));
}
function artOriginal(img, v) {   /* as uploaded: cropped, gently cleaned up (v2 black and white, v3 warm) */
  var c = document.createElement('canvas'); c.width = c.height = ART_N; var x = c.getContext('2d');
  var w = img.naturalWidth, h = img.naturalHeight, z = [1, 1.15, 1.05][v - 1], side = Math.min(w, h) / z;
  x.filter = ['none', 'grayscale(1) contrast(1.18)', 'sepia(.28) contrast(1.06) saturate(1.1)'][v - 1];
  x.drawImage(img, (w - side) / 2, (h - side) * (h > w ? 0.3 : 0.45), side, side, 0, 0, ART_N, ART_N);
  var d = x.getImageData(0, 0, ART_N, ART_N), p = d.data;
  for (var yy = 0; yy < ART_N; yy++) for (var xx = 0; xx < ART_N; xx++) p[(yy * ART_N + xx) * 4 + 3] = Math.round(255 * softRect(xx, yy, 30, 34));
  x.filter = 'none'; x.putImageData(d, 0, 0); return c;
}
function artDuotone(img, v) {
  var pair = [['#1B2A8A', '#FF8CC6'], ['#14213D', '#FCA311'], ['#2D1E2F', '#F2D0A4']][v - 1].map(rgb);
  var z = [1, 1.18, 1.06][v - 1], L = lumOf(cropPhoto(img, z, 0.6)), o = new ImageData(ART_N, ART_N), p = o.data;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    var i = y * ART_N + x, a = smooth(0.5, 0.44, radial(x, y).d); if (a <= 0) continue;
    var t = L[i];
    p[i * 4] = pair[0][0] + (pair[1][0] - pair[0][0]) * t; p[i * 4 + 1] = pair[0][1] + (pair[1][1] - pair[0][1]) * t; p[i * 4 + 2] = pair[0][2] + (pair[1][2] - pair[0][2]) * t; p[i * 4 + 3] = Math.round(255 * a);
  }
  return out(o);
}
/* --- photo-only looks --- */
function hash01(i, seed) { var q = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return q - Math.floor(q); }
function xdog(img, z, q) {   /* ink mask 0..1 from the difference of two blurs; q = share of pixels inked */
  var A = lumOf(cropPhoto(img, z, 1.5)), B = lumOf(cropPhoto(img, z, 3.4)), D = new Float32Array(A.length), M = circleMask(0.5), i;
  for (i = 0; i < D.length; i++) D[i] = A[i] - 0.985 * B[i];
  var eps = pct(D, M, q), hi = pct(D, M, 0.6), phi = 3 / Math.max(0.004, hi - eps), I = new Float32Array(D.length);
  for (i = 0; i < D.length; i++) I[i] = D[i] >= eps ? 0 : smooth(0.22, 0.6, Math.tanh(phi * (eps - D[i])));
  return I;
}
function roughSquare(x, y, m, seed) {   /* soft-edged square block with a slightly torn edge */
  var e = Math.min(x, y, ART_N - 1 - x, ART_N - 1 - y) - m + 6 * Math.sin((x + y) / 23 + seed) + 3 * Math.sin((x - y) / 9 + seed);
  return smooth(0, 4, e);
}
/* Risograph: two inks printed on top of each other, the second slightly out of register, grainy */
function artRiso(img, v) {
  var inks = [['#FF48B0', '#0078BF'], ['#FF6C2F', '#00838A'], ['#FFE800', '#765BA7']][v - 1].map(rgb);
  var z = [1, 1.2, 1.08][v - 1], L = lumOf(cropPhoto(img, z, 1.2)), o = new ImageData(ART_N, ART_N), p = o.data, dx = 7, dy = 5;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    var i = y * ART_N + x, blk = roughSquare(x, y, 40, v); if (blk <= 0) continue;
    var xs = Math.min(ART_N - 1, x + dx), ys = Math.min(ART_N - 1, y + dy), L2 = L[ys * ART_N + xs];
    var d1 = smooth(0.95, 0.35, L[i]) * 0.85 + 0.12, d2 = smooth(0.62, 0.08, L2);   // ink 1 = big flat areas, ink 2 = shadows
    var on1 = hash01(i, 1 + v) < d1 ? 1 : 0, on2 = hash01(i, 9 + v) < d2 ? 1 : 0;
    if (!on1 && !on2) { p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = 255; p[i * 4 + 3] = 0; continue; }
    var c = [255, 255, 255];
    for (var k = 0; k < 3; k++) { if (on1) c[k] = c[k] * inks[0][k] / 255; if (on2) c[k] = c[k] * inks[1][k] / 255; }
    p[i * 4] = c[0]; p[i * 4 + 1] = c[1]; p[i * 4 + 2] = c[2]; p[i * 4 + 3] = Math.round(255 * blk);
  }
  return out(o);
}
/* Comic: flat colours, thick outlines, dot shading in the mid-tones, inside a panel */
function artComic(img, v) {
  var pal = [['#171717', '#E8423F', '#FFD84D', '#FFF6DA'], ['#171717', '#2E6FD8', '#7ED6E8', '#FFFFFF'], ['#171717', '#7A3FA0', '#FF8FB8', '#FFF1F6']][v - 1].map(rgb);
  var z = [1, 1.25, 1.1][v - 1], L = lumOf(cropPhoto(img, z, 2.2)), I = xdog(img, z, 0.16), o = new ImageData(ART_N, ART_N), p = o.data, m = 36, cell = 9;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    var i = y * ART_N + x; if (x < m || y < m || x >= ART_N - m || y >= ART_N - m) continue;
    var border = (x < m + 10 || y < m + 10 || x >= ART_N - m - 10 || y >= ART_N - m - 10), l = L[i], col;
    if (border) col = pal[0];
    else if (l < 0.22) col = pal[0];
    else if (l < 0.55) { var cx = (Math.floor(x / cell) + 0.5) * cell, cy = (Math.floor(y / cell) + 0.5) * cell, r = Math.hypot(x - cx, y - cy); col = r < cell * (0.62 - l * 0.5) ? pal[1] : pal[2]; }
    else if (l < 0.8) col = pal[2];
    else col = pal[3];
    var a = border ? 0 : I[i];
    var c = [col[0] * (1 - a) + 23 * a, col[1] * (1 - a) + 23 * a, col[2] * (1 - a) + 23 * a];
    p[i * 4] = c[0]; p[i * 4 + 1] = c[1]; p[i * 4 + 2] = c[2]; p[i * 4 + 3] = 255;
  }
  return out(o);
}
/* Stencil: one (or two) flat inks cut at the photo's mid-tone, sprayed edge */
function artStencil(img, v, dark) {
  var ink = rgb(dark ? '#F6F1E7' : ['#171717', '#C8102E', '#171717'][v - 1]), ink2 = rgb('#FF6EBD');
  var z = [1, 1.2, 1.08][v - 1], L = lumOf(cropPhoto(img, z, 2.8)), M = circleMask(0.46), t = pct(L, M, 0.45), o = new ImageData(ART_N, ART_N), p = o.data;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    var i = y * ART_N + x, rd = radial(x, y).d, fade = smooth(0.49, 0.4, rd); if (fade <= 0) continue;
    var spray = (hash01(i, 3) - 0.5) * 0.06, a = smooth(t + 0.03, t - 0.03, L[i] + spray), col = ink;
    if (v === 3 && a < 0.5 && L[i] + spray < t + 0.22) { a = 1; col = ink2; }   // second layer in pink
    a *= fade * (rd > 0.4 ? (hash01(i, 5) < fade ? 1 : 0) : 1); if (a <= 0.02) continue;
    p[i * 4] = col[0]; p[i * 4 + 1] = col[1]; p[i * 4 + 2] = col[2]; p[i * 4 + 3] = Math.round(a * 255);
  }
  return out(o);
}
/* Woodcut: wavy carved lines that get thicker in the shadows, plus outlines; one ink */
function artWoodcut(img, v, dark) {
  var inkHex = dark ? '#F6F1E7' : ['#171717', '#B3261E', '#1B2A4A'][v - 1], ink = rgb(inkHex);
  var z = [1, 1.22, 1.08][v - 1], L = lumOf(cropPhoto(img, z, 1.8)), I = xdog(img, z, 0.1), o = new ImageData(ART_N, ART_N), p = o.data, per = [9, 8, 11][v - 1];
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    var i = y * ART_N + x, blk = roughSquare(x, y, 44, v * 3); if (blk <= 0) continue;
    var ph = (y + 7 * Math.sin(x / 37 + v) + 4 * Math.sin(x / 13)) / per, f = Math.abs(ph - Math.round(ph)) * 2;   // 0 at line centre
    var dk = 1 - L[i], a = Math.max(smooth(dk * 0.95 + 0.04, dk * 0.95 - 0.06, f), I[i]);
    if (L[i] < 0.12) a = 1;
    a *= blk; if (a <= 0.03) continue;
    p[i * 4] = ink[0]; p[i * 4 + 1] = ink[1]; p[i * 4 + 2] = ink[2]; p[i * 4 + 3] = Math.round(a * 255);
  }
  return out(o);
}
/* Line drawing: XDoG ink (difference of two blurs, soft threshold). Threshold picked per photo, so faint and hard photos both draw. */
function pct(arr, mask, q) {
  var vals = []; for (var i = 0; i < arr.length; i += 3) if (!mask || mask[i]) vals.push(arr[i]);
  vals.sort(function (a, b) { return a - b; }); return vals[Math.min(vals.length - 1, Math.floor(vals.length * q))] || 0;
}
function circleMask(r) {
  var M = new Uint8Array(ART_N * ART_N);
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) M[y * ART_N + x] = radial(x, y).d < r ? 1 : 0;
  return M;
}
function artLine(img, v, dark) {
  var ink = rgb(dark ? '#F6F1E7' : '#171717'), z = [1, 1.25, 1.1][v - 1];
  var A = lumOf(cropPhoto(img, z, 1.5)), B = lumOf(cropPhoto(img, z, 3.4)), D = new Float32Array(A.length), M = circleMask(0.46);
  for (var i = 0; i < D.length; i++) D[i] = A[i] - 0.985 * B[i];
  var eps = pct(D, M, dark ? 0.09 : [0.2, 0.28, 0.13][v - 1]), hi = pct(D, M, 0.6), phi = 3 / Math.max(0.004, hi - eps);
  var o = new ImageData(ART_N, ART_N), p = o.data;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    i = y * ART_N + x;
    var a = D[i] >= eps ? 0 : Math.tanh(phi * (eps - D[i]));
    a = smooth(0.22, 0.6, a) * smooth(0.5, 0.42, radial(x, y).d); if (a <= 0.03) continue;   // drop faint grain specks
    p[i * 4] = ink[0]; p[i * 4 + 1] = ink[1]; p[i * 4 + 2] = ink[2]; p[i * 4 + 3] = Math.round(Math.min(1, a * 1.15) * 255);
  }
  return out(o);
}
/* Sketchbook: painted colour in a wobbly blob, ink lines on top, paper grain.
   Grey photos are coloured with a gradient map; colour photos are pulled towards the same palette. */
function gradMap(stops, t) {
  var n = stops.length - 1, k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k, a = stops[k], b = stops[k + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
function artSketch(img, v) {
  var z = [1, 1.2, 1.08][v - 1], src = cropPhoto(img, z, 2.4), s = src.data, L = lumOf(src);
  var stops = [['#2B2440', '#7A4B5C', '#D98E6B', '#F4D9B5', '#FFF8EC'], ['#1F3B4D', '#3E7C8C', '#E0A96D', '#F3E3C3', '#FFFBF2'], ['#2E2A24', '#5E6B3E', '#C08A4E', '#EBD5A3', '#FFF9EA']][v - 1].map(rgb);
  var sat = 0, n = 0, i;
  for (i = 0; i < L.length; i += 7) { var r0 = s[i * 4], g0 = s[i * 4 + 1], b0 = s[i * 4 + 2], mx = Math.max(r0, g0, b0), mn = Math.min(r0, g0, b0); sat += mx ? (mx - mn) / mx : 0; n++; }
  var mix = sat / n < 0.12 ? 1 : 0.4;   // grey photo: fully colourise
  var A = lumOf(cropPhoto(img, z, 0.9)), B = lumOf(cropPhoto(img, z, 2.6)), D = new Float32Array(A.length);
  for (i = 0; i < D.length; i++) D[i] = A[i] - 0.985 * B[i];
  var eps = pct(D, circleMask(0.44), 0.12), seed = 7 * v, lv = 5;
  function rnd(k) { var q = Math.sin(k * 12.9898 + seed) * 43758.5453; return q - Math.floor(q); }
  var o = new ImageData(ART_N, ART_N), p = o.data;
  for (var y = 0; y < ART_N; y++) for (var x = 0; x < ART_N; x++) {
    i = y * ART_N + x;
    var rd = radial(x, y), edge = 0.44 + 0.03 * Math.sin(5 * rd.a + v) + 0.015 * Math.sin(13 * rd.a + 2 * v);
    var a = smooth(edge + 0.02, edge - 0.03, rd.d); if (a <= 0) continue;
    var t = Math.round(L[i] * (lv - 1) + (rnd(i) - 0.5) * 0.35) / (lv - 1); t = Math.min(1, Math.max(0, t));
    var g = gradMap(stops, t), c = [s[i * 4], s[i * 4 + 1], s[i * 4 + 2]];
    for (var k = 0; k < 3; k++) c[k] = c[k] * (1 - mix) + g[k] * mix;
    var line = D[i] < eps ? Math.min(0.8, (eps - D[i]) * 40) : 0;
    for (k = 0; k < 3; k++) c[k] = c[k] * (1 - line) + 40 * line;
    p[i * 4] = c[0]; p[i * 4 + 1] = c[1]; p[i * 4 + 2] = c[2]; p[i * 4 + 3] = Math.round(255 * a * (0.84 + 0.16 * rnd(i + 99)));
  }
  return out(o);
}

function getCap() { var c = state.shirt.cap || (state.shirt.cap = { show: false, text: '', font: 'marker', pos: 'below' }); if (c.show === undefined) c.show = !!(c.text && c.text.trim()); return c; }
/* The caption as printed: empty when the customer chose "No text" */
function effCap() { var c = getCap(); return c.show ? c : { text: '', font: c.font, pos: c.pos, show: false }; }
function capSvg(cap, placement, dark, product) {   /* caption as SVG text in the tee's own 600x640 space, so it scales with every mockup */
  if (!cap || !cap.text || !cap.text.trim()) return '';
  var f = CONFIG.capFonts[cap.font] || CONFIG.capFonts.marker, chest = placement === 'chest', txt = f.up ? cap.text.toUpperCase() : cap.text;
  var pc = prodOf(product).cap, sm = product === 'mug' ? 0.8 : 1;
  var size = (chest ? 18 : 40 * sm) * (f.scale || 1), maxW = chest ? 150 : (cap.pos === 'above' ? pc.wa : pc.w), est = txt.length * size * f.w;
  var y = chest ? (cap.pos === 'above' ? 150 : 279) + (product === 'hoodie' ? 12 : 0) : (cap.pos === 'above' ? pc.above : pc.below);
  var fit = est > maxW ? ' textLength="' + maxW + '" lengthAdjust="spacingAndGlyphs"' : '';
  return '<svg class="shirt-art__cap" viewBox="0 0 600 640" aria-hidden="true" focusable="false"><text x="300" y="' + y + '" text-anchor="middle" font-size="' + size.toFixed(1) + '" style="font-family:' + esc(f.family) + (f.weight ? ';font-weight:' + f.weight : '') + '" fill="' + (dark ? '#F6F1E7' : '#171717') + '"' + fit + '>' + esc(txt) + '</text></svg>';
}
function capLabel(cap) { return cap && cap.text && cap.text.trim() ? ', with the words "' + cap.text.trim() + '"' : ''; }
function shirtArt(colour, placement, src, extraAttrs, label, cap, product) {
  var pk = CONFIG.products[product] ? product : 'tee', pr = prodOf(pk); if (!pr.chest) placement = 'front';
  label = label || colour + ' ' + pr.noun + ' with your design on the ' + (placement === 'chest' ? 'chest' : 'front') + capLabel(cap);
  var dark = DARK_TEES.indexOf(colour) > -1, capAbove = cap && cap.text && cap.text.trim() && cap.pos === 'above';
  return '<div class="shirt-art shirt-art--' + pk + (placement === 'chest' ? ' shirt-art--chest' : '') + (dark ? ' shirt-art--dark' : '') + (capAbove ? ' shirt-art--cap-above' : '') + '" style="--shirt:' + colourHex(colour) + '" role="img" aria-label="' + esc(label) + '" ' + (extraAttrs || '') + '>' +
    '<svg class="shirt-art__shirt" viewBox="0 0 600 640" aria-hidden="true" focusable="false"><use href="#' + pr.symbol + '"/></svg>' +
    '<img class="shirt-art__design" ' + artSrc(src, colour) + ' alt="">' + capSvg(cap, placement, dark, pk) +
    (pr.shade ? '<svg class="shirt-art__shade" viewBox="0 0 600 640" aria-hidden="true" focusable="false"><use href="#tshirt-shade"/></svg>' : '') + '</div>';
}
function placementText(p) { return p === 'chest' ? 'small on the chest' : 'front'; }

/* =====================================================================
   Router
   ===================================================================== */
var cur = '';
var TITLES = { '': 'Your idea or photo, on a tee', create: 'Design yours', looks: 'Pick a look', designs: 'Your designs', shirt: 'Your product', basket: 'Your bag', checkout: 'Checkout', confirmed: 'Order confirmed' };
function parseHash() {
  var h = location.hash.replace(/^#\/?/, ''), parts = h.split('?');
  var name = parts[0] || '';
  return { name: TITLES.hasOwnProperty(name) ? name : '', qs: parts[1] || '' };
}
function nav(name) {
  var target = '#/' + name;
  if (location.hash === target || (name === '' && (location.hash === '' || location.hash === '#/'))) render({ focus: 'h1' });
  else location.hash = target;
}
function replaceRoute(name) { history.replaceState(null, '', '#/' + name); }
function guard(name) {
  if (name === 'shirt' && !getSelected()) return 'designs';
  if (name === 'looks' && (!canCreate() || AI)) return 'create';
  if (name === 'checkout' && LIVE) return 'basket';   // payment happens on Stripe
  if (name === 'checkout' && !state.basket.length) return state.order && state.justOrdered ? 'confirmed' : 'basket';
  if (name === 'confirmed' && !state.order) return '';
  return null;
}
function render(opts) {
  opts = opts || {};
  closeOverlay(false);
  if (opts.focus === 'h1' || opts.focus === undefined) $('#live').textContent = '';
  var r = parseHash(), name = r.name;
  if (name === 'create' && /(^|&)idea=/.test(r.qs)) {          // example card / direct link prefill
    var idea = C.ideas[(r.qs.match(/idea=([a-z]+)/) || [])[1]];
    if (idea) { state.mode = 'words'; state.idea = idea.text; state.style = idea.style; T.mod = null; save(); }
    replaceRoute('create');
  }
  var g = guard(name); if (g !== null) { name = g; replaceRoute(g); }
  if (name !== 'basket') { T.justAdded = false; T.removed = null; }
  if (name !== 'checkout') { T.errors = null; T.payError = null; }
  cur = name;
  view().innerHTML = SCREENS[name]();
  renderHeader();
  document.title = TITLES[name] + ' – had to be there.';
  if (opts.keepScroll !== true) window.scrollTo(0, 0);
  var f = opts.focus === undefined ? 'h1' : opts.focus;
  if (T.firstLoad) { T.firstLoad = false; f = null; }
  if (f) {
    var el = (opts.focus && opts.focus !== 'h1' && $(f, view())) || $('[data-autofocus]', view()) || $(f, view()) || $('h1', view());
    if (el) el.focus({ preventScroll: true });
  }
  renderDemo();
  if (name === '') heroReveal();
}
function refresh(focusSel) { render({ keepScroll: true, focus: focusSel || null }); }
window.addEventListener('hashchange', function () { render({ focus: 'h1' }); });
/* LIVE: back from Stripe with ?paid=<session>. The bag was saved as state.checkingOut before leaving. */
function returnFromStripe() {
  var m = /[?&]paid=(cs_[A-Za-z0-9_]+)/.exec(location.search); if (!m) return;
  history.replaceState(null, '', location.pathname + '#/confirmed');
  var sid = m[1], items = state.checkingOut || state.basket.slice();
  state.order = { number: '…', items: items, total: 0, email: '', to: '', postcode: '' };
  state.basket = []; state.checkingOut = null; state.justOrdered = true; save();
  var tries = 0;
  (function poll() {
    api('/api/order?session=' + encodeURIComponent(sid)).then(function (o) {
      state.order.number = o.number; state.order.total = o.total / 100; state.order.email = o.email || ''; state.order.to = o.to || ''; state.order.postcode = o.postcode || ''; save();
      if (cur === 'confirmed') render({ keepScroll: true, focus: null });
      if (!o.paid && ++tries < 10) setTimeout(poll, 1500);   // the payment webhook can take a few seconds
    }, function () { if (++tries < 5) setTimeout(poll, 2000); });
  })();
}
function liveCheckout() {
  if (T.paying || !state.basket.length) return;
  var btn = $('#checkout-btn'); T.checkoutErr = null; var ce = $('#checkout-err'); if (ce) ce.remove();
  var busy = function (on) { T.paying = on; if (!btn) return; if (on) { btn.setAttribute('aria-busy', 'true'); btn.innerHTML = '<span class="btn__spinner" aria-hidden="true"></span>Taking you to payment…'; } else { btn.removeAttribute('aria-busy'); btn.textContent = 'Go to checkout'; } };
  var fail = function (msg) { busy(false); T.checkoutErr = msg; render({ keepScroll: true, focus: '#checkout-err' }); };
  busy(true);
  var pids = state.basket.map(function (b) { var m = /^photo:([^:]+):original:/.exec(b.src); return m ? m[1] : null; }).filter(Boolean);
  Promise.all(pids.map(function (p) { return T.photoUp[p] || null; })).then(function () {
    var problem = null;
    var items = state.basket.map(function (b, n) {
      var it = { product: b.product, colour: b.colour, placement: b.placement, size: b.size, qty: b.qty, cap: b.cap, desc: b.desc || '' };
      var m = /^photo:([^:]+):original:/.exec(b.src);
      if (m) { it.photoId = (state.photoRemote || {})[m[1]]; if (!it.photoId) problem = problem || 'The photo for item ' + (n + 1) + ' didn\'t finish uploading. Remove it, then upload the photo again.'; }
      else if (/^data:image\/svg\+xml/.test(b.src)) it.svg = decodeURIComponent(b.src.slice(b.src.indexOf(',') + 1));
      else problem = problem || 'Item ' + (n + 1) + ' is a sample design we can\'t print. Remove it and make your own.';
      return it;
    });
    if (problem) return fail(problem);
    return api('/api/checkout', { items: items }).then(function (r) {
      state.checkingOut = state.basket.slice(); save(); location.href = r.url;
    }, function (e) { fail(e.message && e.code !== 'offline' && e.code !== 'upstream_error' ? e.message : 'We couldn\'t start the payment. You haven\'t been charged. Try again.'); });
  });
}
if (LIVE) { returnFromStripe(); syncTries(); }

function renderHeader() {
  var steps = { create: [1, 'Start'], looks: [2, 'Pick a look'], designs: [2, 'Pick one'], shirt: [3, 'Your product'] }[cur];
  var n = basketCount();
  var stepsHtml = '';
  if (steps) {
    var items = [1, 2, 3].map(function (i) { return '<li class="steps__item' + (i < steps[0] ? ' is-done' : '') + '"' + (i === steps[0] ? ' aria-current="step"' : '') + '></li>'; }).join('');
    stepsHtml = '<div class="steps"><p class="steps__text">Step ' + steps[0] + ' of 3 <span class="steps__name">' + steps[1] + '</span></p><ol class="steps__list" aria-hidden="true">' + items + '</ol></div>';
  }
  /* One wordmark only (v3). Section links work from any screen: they return to the homepage, then scroll. */
  $('#header').innerHTML = '<div class="header__inner"><a class="wordmark" href="#/" data-wordmark aria-label="had to be there. Home">' + art('wordmark') + '</a>' +
    '<nav class="header__nav" aria-label="Main"><a class="header__link" href="#/" data-action="goto-section" data-section="how">How it works</a><a class="header__link" href="#/" data-action="goto-section" data-section="faq">Questions</a>' +
    '<a class="header__link header__bag' + (T.bump ? ' is-bumped' : '') + '" href="#/basket" aria-label="Bag, ' + n + (n === 1 ? ' item' : ' items') + '">Bag (<span class="header__count">' + n + '</span>)</a></nav></div>' + stepsHtml;
  T.bump = false;
}

/* =====================================================================
   Screens (templates)
   ===================================================================== */
var SCREENS = {};

/* ---------- 1 Landing (v3 "Unofficial merch") ---------- */
/* Fictional example stories, not testimonials. Each "Use this idea" prefills C.ideas[key] and the subject keywords
   route the story to matching art (shortcut / fork / cake), so the card, the prefill and the designs agree. */
var STORIES = [
  { key: 'shortcut', title: 'The great shortcut', line: 'Five minutes became an expedition.', colour: 'White', src: 'assets/designs/cartoon-shortcut.svg', bubble: 'pink' },
  { key: 'fork', title: 'Four days. One fork.', line: 'We packed everything except cutlery.', colour: 'Black', src: 'assets/designs/cartoon-fork.svg', bubble: 'cobalt' },
  { key: 'cake', title: 'The birthday suspect', line: 'The cake never stood a chance.', colour: 'White', src: 'assets/designs/cartoon-cake.svg', bubble: 'pink' }
];
function bubble(cls) { return '<span class="bubble ' + cls + '" aria-hidden="true">' + art('bubble') + '</span>'; }
/* "Who's it for?" tiles: each one opens the maker set up for that case */
var OCCASIONS = {
  nan: { title: 'Nan and Grandad', line: 'Their best photo, drawn in a style you pick.', mode: 'photo', who: 'person', style: 'flatcolour', ask: 'Upload a photo of them. Close-ups work best.' },
  pet: { title: 'The dog (or cat)', line: 'Ears, whiskers, attitude, all of it.', mode: 'photo', who: 'pet', style: 'sticker', ask: 'Upload a photo of your pet. Get down to their level.' },
  mates: { title: 'Your mates', line: 'The story only your lot will get.', mode: 'words', style: 'boldline', idea: 'Dave asleep on a sunlounger, sunburnt in the shape of a book' },
  mum: { title: 'Mum', line: 'The thing she always does, on a mug.', mode: 'words', style: 'flatcolour', idea: 'Mum dancing in the kitchen with a wooden spoon as a microphone', product: 'mug' },
  drawing: { title: 'A kid\'s drawing', line: 'Print it as it is, or have it redrawn as clean artwork.', mode: 'photo', who: 'drawing', style: 'popink', ask: 'Upload a photo of the drawing, flat and from straight above.' }
};
function FAQ() {
  return [
    ['Is it really free to try?', 'Yes. Each try draws 3 designs, and you get ' + CONFIG.freeTries + ' tries free (' + CONFIG.extraTries + ' more if you add your email). You only pay if you order.'],
    ['Will it look like them?', 'We draw them, we don\'t copy the photo, so expect a likeness with character rather than a passport photo. Don\'t love it? Try again or pick another style. Want the photo exactly as it is? Choose "As is".'],
    ['What photo works best?', 'A close-up in good light, with the whole face and hair (or ears) in the frame. For a drawing, lay it flat and take the photo from straight above.'],
    ['Can I change it after I order?', 'We send it to print straight away, so check the preview first. Nothing is printed until you tick that it looks right.'],
    ['When will it arrive?', 'Each one is printed to order in the UK. Order today and it should arrive ' + ARRIVES_TXT + '. You\'ll see the date before you pay.'],
    ['What if it\'s printed wrong?', 'Send us a photo within 30 days and we\'ll reprint it or refund you. No need to send it back.'],
    ['What happens to my photos?', 'They\'re only used to make your designs and print your order. Photos you don\'t order with are deleted within 7 days, and order files 30 days after printing. We never share them or use them to train AI.']
  ];
}
SCREENS[''] = function () {
  var EXAMPLES = [
    { product: 'tee', colour: 'White', src: 'assets/designs/cartoon-shortcut.svg', title: 'The great shortcut', on: 'From "a hiking boot on a very long shortcut", on a tee', bubble: 'pink' },
    { product: 'mug', colour: 'White', src: 'assets/designs/cartoon-cake.svg', title: 'The birthday suspect', on: 'From "a guilty dog next to an empty cake plate", on a mug', bubble: 'cobalt' },
    { product: 'tote', colour: 'Natural', src: 'assets/designs/cartoon-fork.svg', title: 'Four days. One fork.', on: 'From "one fork for a whole camping trip", on a tote bag', bubble: 'pink' }
  ];
  var cards = EXAMPLES.map(function (c, i) {
    return '<li class="story story--example"><div class="story__media">' + bubble('bubble--' + c.bubble + ' story__bubble story__bubble--' + (i + 1)) +
      shirtArt(c.colour, 'front', c.src, '', c.colour + ' ' + prodOf(c.product).noun + ' printed with ' + c.title, null, c.product) + '</div>' +
      '<h3 class="story__title">' + c.title + '</h3><p class="story__line">' + c.on + '</p></li>';
  }).join('');
  var looks = [['boldline', 'Bold line'], ['flatcolour', 'Flat caricature'], ['sticker', 'Sticker']].map(function (l, i) {
    return '<li class="look look--' + (i + 1) + '"><img src="assets/designs/ai-style-' + l[0] + '.svg" alt="' + l[1] + ' style" width="400" height="400"><span class="look__name">' + l[1] + '</span></li>';
  }).join('');
  return '<main id="main" class="home">' +
    '<section class="hero on-cobalt" aria-labelledby="hero-title"><div class="hero__inner">' +
      '<div class="hero__copy">' +
        '<h1 id="hero-title" class="hero__title" tabindex="-1">Your idea or photo, <span class="hero__break">on a tee.</span></h1>' +
        '<p class="hero__sub">Describe a picture or upload a photo. We draw it in the style you choose and print it on a tee, hoodie, tote or mug.</p>' +
        '<a class="btn btn--alt hero__cta" href="#/create">Try it free</a>' +
        '<p class="hero__facts">See it on your tee before you pay<br>From <span class="t-num">£' + money(CONFIG.products.mug.price) + '</span> · Printed in the UK · Delivery included</p>' +
      '</div>' +
      '<div class="hero__media">' + bubble('bubble--pink hero__bubble') +
        '<div class="hero__tee" id="hero-tee">' + shirtArt('White', 'front', 'assets/designs/cartoon-shortcut.svg', 'data-hero-tee', 'White tee printed with The great shortcut: a hiking boot and an absurdly winding route, captioned 5 minutes, 11 kilometres') + '</div>' +
        '<div class="hero__extra hero__extra--tote" aria-hidden="true">' + shirtArt('Natural', 'front', 'assets/designs/cartoon-shortcut.svg', '', ' ', null, 'tote') + '</div>' +
        '<div class="hero__extra hero__extra--mug" aria-hidden="true">' + shirtArt('White', 'front', 'assets/designs/cartoon-shortcut.svg', '', ' ', null, 'mug') + '</div>' +
      '</div>' +
    '</div></section>' +
    '<section class="occasions" id="for" aria-labelledby="for-title"><div class="wrap">' +
      '<h2 id="for-title" class="section-statement" tabindex="-1">Who\'s it for?</h2>' +
      '<p class="section-intro">Pick one and we\'ll set it up for you.</p>' +
      '<ul class="occasions__grid">' + Object.keys(OCCASIONS).map(function (k, i) {
        var o = OCCASIONS[k];
        return '<li><a class="occ occ--' + (i % 3) + '" href="#/create" data-action="occasion" data-occ="' + k + '"><span class="occ__title">' + o.title + '</span><span class="occ__line">' + o.line + '</span>' +
          '<span class="occ__how">' + (o.mode === 'photo' ? icon('photo', true) + 'Upload a photo' : icon('tick', true) + 'Describe it') + '</span></a></li>';
      }).join('') + '</ul></div></section>' +
    '<section class="stories" id="examples" aria-labelledby="ideas-title"><div class="wrap">' +
      '<h2 id="ideas-title" class="section-statement" tabindex="-1">A few we made.</h2>' +
      '<p class="section-intro">Each one started as a single sentence.</p>' +
      '<ul class="stories__grid">' + cards + '</ul></div></section>' +
    '<section class="how on-pink" id="how" aria-labelledby="how-title"><div class="wrap">' +
      '<h2 id="how-title" class="section-statement" tabindex="-1">How it works</h2>' +
      '<ol class="how__steps">' +
        '<li class="how__step how__step--story"><div class="how__visual">' + bubble('bubble--white how__bubble') +
          '<p class="how__note"><img src="assets/designs/note-1.svg" alt="" width="300" height="60"><img src="assets/designs/note-2.svg" alt="" width="180" height="60"><span class="sr-only">That five-minute shortcut…</span></p></div>' +
          '<p class="how__label"><span class="how__num">1</span>Describe it or upload a photo</p></li>' +
        '<li class="how__step how__step--looks"><ul class="how__looks how__visual">' + looks + '</ul><p class="how__label"><span class="how__num">2</span>Pick a style</p></li>' +
        '<li class="how__step how__step--tee"><div class="how__visual">' + shirtArt('White', 'front', 'assets/designs/cartoon-shortcut.svg', '', 'The chosen design on a white tee, a hoodie and a mug') + '<div class="how__extra how__extra--hoodie" aria-hidden="true">' + shirtArt('Heather grey', 'chest', 'assets/designs/cartoon-shortcut.svg', '', ' ', null, 'hoodie') + '</div><div class="how__extra how__extra--mug" aria-hidden="true">' + shirtArt('White', 'front', 'assets/designs/cartoon-shortcut.svg', '', ' ', null, 'mug') + '</div></div><p class="how__label"><span class="how__num">3</span>Pick a tee, hoodie, tote or mug</p></li>' +
      '</ol></div></section>' +
    '<section class="faq" id="faq" aria-labelledby="faq-title"><div class="wrap">' +
      '<h2 id="faq-title" class="section-statement" tabindex="-1">Questions</h2><div class="faq__list">' +
      FAQ().map(function (q) { return '<details class="faq__item"><summary class="faq__q">' + q[0] + '</summary><div class="faq__a"><p>' + q[1] + '</p></div></details>'; }).join('') +
      '</div></div></section>' +
    '<section class="closer" aria-labelledby="closer-title"><div class="closer__inner">' +
      '<figure class="closer__fabric" aria-hidden="true">' + fabricCloseUp() + '</figure>' +
      '<div class="closer__copy"><h2 id="closer-title" class="section-statement">Got an idea or a photo?</h2>' +
        '<p class="section-intro">See it before you pay. Nothing\'s charged until you order.</p>' +
        '<a class="btn btn--primary" href="#/create">Make yours</a></div>' +
    '</div></section>' +
  '</main>' + footerHtml();
};
/* Close-up of printed ink on jersey: the real print file, magnified, pushed through a knit texture. */
function fabricCloseUp() {
  return '<svg class="fabric" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" focusable="false">' +
    '<defs><filter id="fab-ink" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9 .45" numOctaves="2" seed="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="7"/></filter>' +
    '<pattern id="fab-knit" width="10" height="12" patternUnits="userSpaceOnUse"><path d="M0 0 Q2.5 6 5 12 M5 0 Q7.5 6 10 12" stroke="#000" stroke-opacity=".10" stroke-width="2.2" fill="none"/><path d="M5 0 Q2.5 6 0 12 M10 0 Q7.5 6 5 12" stroke="#fff" stroke-opacity=".5" stroke-width="1.2" fill="none"/></pattern>' +
    '<radialGradient id="fab-light" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient></defs>' +
    '<rect width="600" height="360" fill="#F6F5F2"/>' +
    '<g filter="url(#fab-ink)"><image href="assets/designs/cartoon-shortcut.svg" x="-860" y="-1000" width="1700" height="1700"/></g>' +
    '<rect width="600" height="360" fill="url(#fab-knit)"/><rect width="600" height="360" fill="url(#fab-light)"/></svg>';
}
function footerHtml() {
  return '<footer class="footer"><div class="footer__inner"><a class="footer__mark" href="#/" aria-label="had to be there. Home">' + art('wordmark') + '</a>' +
    '<p class="footer__line">Your idea or photo on a tee, hoodie, tote or mug.</p>' +
    '<ul class="footer__links"><li><a class="link" href="#/" data-action="info-sheet" data-sheet="delivery">Delivery</a></li>' +
    '<li><a class="link" href="#/" data-action="info-sheet" data-sheet="policy">Reprint policy</a></li>' +
    '<li><a class="link" href="#/" data-action="info-sheet" data-sheet="privacy">Privacy</a></li>' +
    '<li><a class="link" href="#/" data-action="info-sheet" data-sheet="terms">Terms</a></li>' +
    '<li><a class="link" href="#/" data-action="info-sheet" data-sheet="contact">Contact</a></li></ul></div></footer>';
}

/* Hero reveal: the route draws itself, then the rest of the print settles into the cotton. Plays once per page view. */
function heroReveal() {
  var tee = $('[data-hero-tee]'); if (!tee || tee.dataset.revealed) return;
  tee.dataset.revealed = '1';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !window.fetch) return;   /* the static print is already there */
  fetch('assets/designs/hero-shortcut.svg').then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (txt) {
    var img = tee.querySelector('.shirt-art__design'); if (!img || !document.body.contains(tee)) return;
    var holder = document.createElement('div'); holder.className = 'shirt-art__design shirt-art__design--live'; holder.setAttribute('aria-hidden', 'true');
    holder.innerHTML = txt;
    img.replaceWith(holder);
    requestAnimationFrame(function () { requestAnimationFrame(function () { tee.classList.add('is-revealing'); }); });
  }).catch(function () { /* keep the static print */ });
}

/* ---------- 2 Create ---------- */
function tplUploadMsg() {
  var m = T.upMsg; if (!m) return '';
  return '<div class="notice notice--error" role="alert" id="up-msg" tabindex="-1"><span class="notice__icon">' + icon('stop') + '</span><div class="notice__body"><p>' + C.up[m] + '</p><div class="row"><button class="btn btn--secondary" type="button" data-action="pick-photo">Choose a different photo</button></div></div></div>';
}
function thumbHtml(src) {
  return src ? '<img class="upload__thumb" src="' + src + '" alt="Your photo">' :
    '<span class="upload__thumb upload__thumb--ph" role="img" aria-label="Your photo">' + icon('photo') + '</span>';
}
function tplPhotoTips() {
  var tips = state.who === 'drawing' ? ['Lay the drawing flat in good light', 'Take it from straight above', 'Get the whole drawing in, close to the edges']
    : state.who === 'pet' ? ['Close up, at their eye level', 'Whole head in, ears and all', 'Good light, not blurry'] : ['Close up: whole face and hair in the frame', 'Good light, not blurry', 'One photo can have up to 3 people or pets'];
  return '<div class="photo-tips"><p class="photo-tips__title">For the best result</p><ul class="photo-tips__list">' + tips.map(function (t) { return '<li>' + icon('tick', true) + t + '</li>'; }).join('') + '</ul></div>';
}
function tplWho() {
  return '<fieldset class="who"><legend class="field__label">Who\'s in it? <span class="t-muted">(optional, helps us draw it)</span></legend><div class="who__chips">' +
    WHO.map(function (w) { return '<label class="who__chip"><input class="who__input" type="radio" name="who" value="' + w[0] + '"' + (state.who === w[0] ? ' checked' : '') + '><span>' + w[1] + '</span></label>'; }).join('') + '</div></fieldset>';
}
function tplUpload() {
  var p = state.photo, u = T.upload;
  if (u) {
    return '<p class="field__label">Your photo</p><div class="upload__preview">' + thumbHtml(u.thumb) +
      '<div class="progress" ><span class="progress__label" id="pg-label">Uploading your photo… ' + u.pct + '%</span><div class="progress__track" role="progressbar" aria-labelledby="pg-label" aria-valuenow="' + u.pct + '" aria-valuemin="0" aria-valuemax="100"><div class="progress__bar" id="pg-bar" style="--progress:' + u.pct + '%"></div></div></div></div>' +
      '<button class="btn btn--text pi0" type="button" data-action="cancel-upload">Cancel upload</button>' +
      '<div id="up-slow" role="status">' + (u.slow ? '<div class="notice notice--info"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p>This is taking longer than usual. It may be a slow connection. You can keep waiting or cancel.</p></div></div>' : '') + '</div>';
  }
  var hint = '<span class="field__hint field__hint--flush" id="photo-hint">JPG, PNG, WebP, HEIC, AVIF or GIF, up to 20 MB.</span>';
  var accept = 'image/*,.heic,.heif,.webp,.avif,.jxl,.tif,.tiff';
  if (!p) {
    return '<p class="field__label" id="photo-label">Your photo</p><label class="upload' + (T.upMsg ? ' upload--error' : '') + '"><input class="upload__input" id="photo-input" type="file" accept="' + accept + '" aria-labelledby="photo-label photo-btn" aria-describedby="photo-hint photo-rights' + (T.upMsg ? ' up-msg' : '') + '">' +
      '<span class="upload__icon">' + icon('photo') + '</span><span class="upload__button" id="photo-btn">Choose a photo</span>' + hint + '</label>' +
      tplPhotoTips() + '<p class="t-muted" id="photo-rights">Only use photos you took or have permission to use. Check your mates are fine with it. <a class="link" href="#/" data-action="info-sheet" data-sheet="privacy">How we handle photos</a></p>' + tplUploadMsg();
  }
  var status = p.status === 'ready' ? '<p class="photo-ready__status" role="status">' + icon('tick', true) + 'Photo added. Looks good.</p>' : '<p>Your photo</p>';
  var extra = '';
  if (p.status === 'warn') extra = '<div class="notice notice--warning" role="status"><span class="notice__icon">' + icon('warn') + '</span><div class="notice__body"><p>' + C.up.warnBlurry + '</p><div class="row"><button class="btn btn--secondary" type="button" data-action="use-anyway">Use it anyway</button><button class="btn btn--text" type="button" data-action="pick-photo">Choose a different photo</button></div></div></div>';
  if (p.status === 'failed') extra = '<div class="notice notice--error" role="alert" id="up-msg" tabindex="-1"><span class="notice__icon">' + icon('stop') + '</span><div class="notice__body"><p>' + C.up.errNetwork + '</p><div class="row"><button class="btn btn--secondary" type="button" data-action="retry-upload">Try again</button></div></div></div>';
  var change = p.status === 'failed' ? '' : '<div class="row row--tight"><button class="btn btn--text" type="button" data-action="pick-photo">Change photo</button><button class="btn btn--text" type="button" data-action="remove-photo">Remove photo</button></div>';
  return '<div class="photo-ready">' + thumbHtml(p.thumb) + '<div class="photo-ready__body">' + status + change + '</div></div>' + extra + tplUploadMsg() +
    '<input id="photo-input-h" type="file" accept="' + accept + '" hidden>';
}
function tplMod() {
  var m = T.mod; if (!m) return '';
  var c = C.mod[m.cat];
  var act = state.mode === 'photo' ? ['pick-photo', 'Choose a different photo'] : ['focus-idea', 'Change the story'];
  return scene('moderation-block', 'scene--sm') + '<div class="notice notice--moderation" role="alert" tabindex="-1" id="mod-notice"><span class="notice__icon">' + icon('stop') + '</span><div class="notice__body"><p class="notice__title">' + c.h + '</p><p>' + c.b + '</p>' +
    '<div class="row"><button class="btn btn--secondary" type="button" data-action="' + act[0] + '">' + act[1] + '</button></div>' +
    '<p class="t-muted">This didn\'t use any of your tries.</p><p class="t-small t-muted">Think we\'ve got this wrong? Email <a href="mailto:hello@hadtobethere.co.uk">hello@hadtobethere.co.uk</a> and we\'ll take a look.</p></div></div>';
}
function tplCreateAction() {
  if (T.creating) return '<button class="btn btn--primary btn--block" type="button" aria-busy="true"><span class="btn__spinner" aria-hidden="true"></span>Drawing…</button><p class="t-small t-muted" id="create-tries">' + triesText() + '</p>';
  if (state.tries.left <= 0) {
    return scene('limit-reached', 'scene--sm') + '<p>That\'s your free tries. You can still order any design you\'ve made.</p>' +
      (state.tries.unlocked ? '' : '<button class="btn btn--primary btn--block" type="button" aria-haspopup="dialog" data-action="open-unlock" data-ctx="create" >Get 5 more tries</button>') +
      '<a class="btn btn--text btn--block" href="#/designs">See your designs</a>';
  }
  var ok = canCreate();
  var reason = state.mode === 'photo' ? 'Upload a photo to continue' : 'Describe the picture to continue';
  var label = state.mode === 'photo' && state.aiStyle === 'asis' && AI ? 'Use my photo' : AI ? 'Draw my design' : (state.mode === 'photo' ? 'See it in every style' : 'See sample designs');
  return '<button class="btn btn--primary btn--block" id="create-btn" type="submit" form="create-form"' + (ok ? '' : ' aria-disabled="true"') + ' aria-describedby="' + (ok ? '' : 'create-reason ') + 'create-tries">' + label + '</button>' +
    (ok ? '' : '<p class="btn__reason" id="create-reason">' + reason + '</p>') + '<p class="t-small t-muted" id="create-tries">' + (state.mode === 'photo' && state.aiStyle === 'asis' ? 'Printing your photo as is doesn\'t use a try' : triesText()) + '</p>';
}
/* Drawing style picker: the 6 live styles (with a sample tile each) when Claude can draw, else the 4 sample-drawing looks */
function tplStylePicker() {
  if (AI) {
    var photo = state.mode === 'photo';
    if (!AI_STYLES[state.aiStyle] && !(photo && state.aiStyle === 'asis')) state.aiStyle = 'flatcolour';
    var p = state.photo, small = p && p.w && Math.min(p.w, p.h) < 1000;
    var asis = photo ? '<label class="style-tile style-tile--asis" for="aistyle-asis"><input class="style-tile__input" type="radio" name="aistyle" id="aistyle-asis" value="asis"' + (state.aiStyle === 'asis' ? ' checked' : '') + '>' +
      (p && p.thumb ? '<img class="style-tile__img style-tile__img--photo" src="' + p.thumb + '" alt="" width="400" height="400">' : '<span class="style-tile__img style-tile__img--ph">' + icon('photo') + '</span>') +
      '<span class="style-tile__name">As is</span><span class="style-tile__desc">Print my photo, no drawing</span></label>' : '';
    var note = photo && state.aiStyle === 'asis' && small ? '<p class="field__hint asis-note" id="asis-note">Your photo is ' + p.w + ' × ' + p.h + ' px. Printed as is it may look soft; a drawn style prints sharp at any size.</p>' : '';
    var live = $('#ai-note'); if (live) live.hidden = photo && state.aiStyle === 'asis';
    return '<fieldset><legend class="sr-only">Drawing style</legend><div class="style-tiles">' + asis + Object.keys(AI_STYLES).map(function (k, i) {
      var st = AI_STYLES[k];
      return '<label class="style-tile" for="aistyle-' + i + '"><input class="style-tile__input" type="radio" name="aistyle" id="aistyle-' + i + '" value="' + k + '"' + (state.aiStyle === k ? ' checked' : '') + '>' +
        '<img class="style-tile__img" src="assets/designs/ai-style-' + k + '.svg" alt="" width="400" height="400"><span class="style-tile__name">' + st.name + '</span><span class="style-tile__desc">' + st.desc + (st.lightOnly ? ' · light colours only' : '') + '</span></label>';
    }).join('') + '</div></fieldset>' + note;
  }
  return '<fieldset><legend class="sr-only">Drawing style</legend><div class="segmented">' + Object.keys(CONFIG.styles).map(function (k, i) {
    return '<div class="segmented__item"><input class="segmented__input" type="radio" name="style" id="style-' + i + '" value="' + k + '"' + (state.style === k ? ' checked' : '') + '><label class="segmented__label" for="style-' + i + '">' + CONFIG.styles[k].name + '</label></div>';
  }).join('') + '</div></fieldset>';
}
SCREENS.create = function () {
  var words = state.mode === 'words', left = 300 - state.idea.length, cap = getCap();
  if (!CONFIG.styles[state.style]) state.style = 'cartoon';
  var chips = C.chips.map(function (c) { return '<button class="chip" type="button" data-action="chip" data-fill="' + esc(c[1]) + '">' + c[0] + '</button>'; }).join('');
  var startCard = function (val, id, ic, title, desc) {
    return '<label class="start-card" for="' + id + '"><input class="start-card__input" type="radio" name="mode" id="' + id + '" value="' + val + '"' + (state.mode === val ? ' checked' : '') + '>' +
      '<span class="start-card__icon" aria-hidden="true">' + ic + '</span><span class="start-card__text"><span class="start-card__title">' + title + '</span><span class="start-card__desc">' + desc + '</span></span>' +
      '<span class="start-card__mark" aria-hidden="true">' + icon('tick', true) + '</span></label>';
  };
  var penIcon = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4M14 20h6"/></svg>';
  var textChoice = [['no', 'No text'], ['yes', 'Add text']].map(function (o, i) {
    var on = (o[0] === 'yes') === !!cap.show;
    return '<div class="segmented__item"><input class="segmented__input" type="radio" name="captoggle" id="captoggle-c' + i + '" value="' + o[0] + '"' + (on ? ' checked' : '') + '><label class="segmented__label" for="captoggle-c' + i + '">' + o[1] + '</label></div>';
  }).join('');
  return '<main id="main"><form id="create-form" class="page page--wide stack--lg" data-form="create" novalidate>' +
    '<div class="page-head"><h1 id="create-title" tabindex="-1">Design yours</h1><p class="page-head__sub">Two ways to start: describe a picture and we\'ll draw it, or upload a photo.</p></div><div class="create-layout"><div class="stack--lg create-layout__input">' +
    '<fieldset class="start-step"><legend class="step-legend"><span class="step-num">1</span>How do you want to start?</legend><div class="start-cards">' +
      startCard('words', 'mode-words', penIcon, 'Describe it', 'Describe the picture in a few words. We draw 3 designs.') +
      startCard('photo', 'mode-photo', icon('photo'), 'Upload a photo', 'A person, a pet or a moment. We draw it for you.') +
    '</div></fieldset>' +
    '<div id="panel-photo" class="stack start-panel"' + (words ? ' hidden' : '') + '>' + (OCCASIONS[state.occ] && OCCASIONS[state.occ].ask ? '<p class="occ-ask">' + OCCASIONS[state.occ].ask + '</p>' : '') + tplWho() + '<div id="upload-region" class="stack--sm">' + tplUpload() + '</div></div>' +
    '<div id="panel-words" class="stack start-panel"' + (words ? '' : ' hidden') + '><div class="field"><label class="field__label" for="idea">Describe the picture</label>' +
      '<span class="field__hint" id="idea-hint">Who or what, doing what, where. For example: "a seagull stealing chips on Brighton pier".</span>' +
      '<textarea class="field__control" id="idea" name="idea" maxlength="300" rows="4" placeholder="A dog in sunglasses surfing a giant wave" aria-describedby="idea-hint idea-counter">' + esc(state.idea) + '</textarea>' +
      '<span class="field__counter" id="idea-counter">' + (left <= 0 ? "You've reached 300 characters" : left + ' characters left') + '</span></div></div>' +
    '<fieldset class="start-step cap-create"><legend class="step-legend"><span class="step-num">2</span>Text on it?</legend>' +
      '<p class="field__hint" id="cap-create-hint">Works with either start. You can change it later and pick the lettering.</p>' +
      '<div class="segmented cap-toggle">' + textChoice + '</div>' +
      '<div class="field" id="cap-create-field"' + (cap.show ? '' : ' hidden') + '><label class="field__label" for="cap-create">Your words</label>' +
      '<input class="field__control" id="cap-create" type="text" maxlength="' + CONFIG.capMax + '" autocomplete="off" placeholder="Four days. One fork." value="' + esc(cap.text) + '" aria-describedby="cap-create-hint"></div></fieldset>' +
    '<section class="start-step" id="style-step" aria-labelledby="style-title"' + (!AI && !words ? ' hidden' : '') + '><h2 class="step-legend" id="style-title"><span class="step-num">3</span>Pick a style</h2>' +
      '<div id="style-region">' + tplStylePicker() + '</div><p class="ai-note t-small" id="ai-note"' + (state.mode === 'photo' && state.aiStyle === 'asis' ? ' hidden' : '') + '>' + aiNote() + '</p></section>' +
    '<div id="mod-msg">' + tplMod() + '</div></div>' +
    '</div></form>' +
    '<div class="sticky-bar"><div class="sticky-bar__inner sticky-bar__inner--wide"><div id="create-action">' + tplCreateAction() + '</div></div></div></main>';
};
function refreshUpload(focusSel) { var r = $('#upload-region'); if (r) { r.innerHTML = tplUpload(); if (focusSel) { var f = $(focusSel); if (f) f.focus(); } } refreshAction(); }
function refreshAction() { var a = $('#create-action'); if (a) { var ok = canCreate() + '|' + state.mode + '|' + state.tries.left + '|' + T.creating; a.innerHTML = tplCreateAction(); T.lastOk = ok; } }
function refreshMod(focus) { var m = $('#mod-msg'); if (!m) return; m.innerHTML = tplMod(); if (focus && T.mod) { var n = $('#mod-notice'); if (n) { n.focus(); n.scrollIntoView({ block: 'center' }); } } }
function clearMod() { if (T.mod) { T.mod = null; refreshMod(false); } }

/* Upload (real file input; fake progress) */
function upError(code) {
  T.upMsg = code; refreshUpload('#up-msg'); var n = $('#up-msg'); if (n) n.scrollIntoView({ block: 'center' });
}
function readImage(file) {
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      try {
        var w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, 240 / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        var s2 = Math.min(1, 720 / Math.max(w, h)), c2 = document.createElement('canvas'); c2.width = Math.max(1, Math.round(w * s2)); c2.height = Math.max(1, Math.round(h * s2));
        var x2 = c2.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, c2.width, c2.height); x2.drawImage(img, 0, 0, c2.width, c2.height);
        var out = { thumb: c.toDataURL('image/jpeg', 0.72), src: c2.toDataURL('image/jpeg', 0.86), w: w, h: h };
        if (!LIVE) { URL.revokeObjectURL(url); return res(out); }
        var s3 = Math.min(1, 2800 / Math.max(w, h)), c3 = document.createElement('canvas'); c3.width = Math.max(1, Math.round(w * s3)); c3.height = Math.max(1, Math.round(h * s3));   // print copy for "As is"
        var x3 = c3.getContext('2d'); x3.fillStyle = '#fff'; x3.fillRect(0, 0, c3.width, c3.height); x3.drawImage(img, 0, 0, c3.width, c3.height);
        URL.revokeObjectURL(url); c3.toBlob(function (b) { out.hi = b; res(out); }, 'image/jpeg', 0.86);
      } catch (e) { rej(e); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('decode')); };
    img.src = url;
  });
}
var IMG_TYPES = { jpg: 'jpe?g|pjpeg', png: 'png|apng', webp: 'webp', avif: 'avif', gif: 'gif', bmp: 'bmp|x-ms-bmp', tif: 'tiff?', heic: 'heic|heif|heic-sequence|heif-sequence', jxl: 'jxl' };
var IMG_EXTS = ['jpg', 'jpeg', 'jfif', 'pjpeg', 'png', 'apng', 'webp', 'avif', 'gif', 'bmp', 'tif', 'tiff', 'heic', 'heif', 'jxl'];
var IMG_TYPE_RE = new RegExp('^image\\/(' + Object.keys(IMG_TYPES).map(function (k) { return IMG_TYPES[k]; }).join('|') + ')$');
var NO_PREVIEW_RE = /^(heic|heif|tif|tiff|jxl)$/;   // real formats some browsers can't draw: accepted, just no thumbnail
function handleFile(file) {
  T.upMsg = null; clearMod();
  var ext = (file.name.split('.').pop() || '').toLowerCase();
  var ok = IMG_TYPE_RE.test(file.type) || IMG_EXTS.indexOf(ext) > -1;
  if (!ok) return upError('errType');
  if (file.size > CONFIG.upload.maxBytes) return upError('errLarge');
  var noPreview = NO_PREVIEW_RE.test(ext) || /(heic|heif|tiff|jxl)/.test(file.type);
  readImage(file).then(function (r) {
    if (Math.min(r.w, r.h) < CONFIG.upload.minSide) return upError('errSmall');
    var pid = storePhoto(r.src); if (LIVE && r.hi) uploadPhoto(pid, r.hi);
    startUpload({ name: file.name, thumb: r.thumb, pid: pid, w: r.w, h: r.h });
  }, function () {
    if (noPreview) return startUpload({ name: file.name, thumb: null });   // this browser can't decode it: size check skipped
    upError('errType');
  });
}
function startUpload(info) {
  clearInterval(T.upTimer);
  var d = state.demo.nextUpload; state.demo.nextUpload = null; save();
  T.upMsg = null; T.upload = { pct: 0, thumb: info.thumb, slow: false };
  refreshUpload();
  announce('Uploading photo, 0%');
  T.upTimer = setInterval(function () {
    T.upload.pct += 25;
    var p = T.upload.pct; announce('Uploading photo, ' + p + '%');
    var l = $('#pg-label'), b = $('#pg-bar'), t = $('.progress__track');
    if (l) l.textContent = 'Uploading your photo… ' + p + '%';
    if (b) b.style.setProperty('--progress', p + '%');
    if (t) t.setAttribute('aria-valuenow', p);
    if (p >= 100) {
      clearInterval(T.upTimer); T.upload = null;
      var flagged = detectMod(info.name);
      var status = d === 'network' ? 'failed' : (d === 'blurry' || /blur|dark/i.test(info.name) ? 'warn' : 'ready');
      state.photo = { name: info.name, thumb: info.thumb, pid: info.pid || null, status: status, w: info.w || null, h: info.h || null }; save();
      var srg = $('#style-region'); if (srg) srg.innerHTML = tplStylePicker();
      Array.prototype.forEach.call(document.querySelectorAll('input[name="style"]'), function (r) {   // "Pick a look" previews switch to the customer's photo
        var im = r.parentNode.querySelector('.option__thumb'); if (im) setArtSrc(im, info.pid && status !== 'failed' ? 'photo:' + info.pid + ':' + r.value + ':1' : designSrc(r.value, 'dog'));
      });
      refreshUpload(status === 'failed' ? '#up-msg' : null);
      if (status === 'ready') announce('Photo added');
      if (info.pid && status !== 'failed') checkPhoto(info.pid);
      if (flagged) { T.mod = { cat: flagged }; refreshMod(true); }
    }
  }, CONFIG.upload.stepMs);
}
/* Claude looks at each uploaded photo for hate symbols and explicit images (quick tier, one call per photo).
   Hate is blocked by choice; explicit photos of real people are blocked because sharing intimate images without consent is an offence in the UK and printers refuse them. */
/* LIVE: the photo goes to our server, which checks it and keeps it for "As is" prints (deleted after 7 days if not ordered) */
T.photoUp = {};
function uploadPhoto(pid, blob) {
  T.photoUp[pid] = api('/api/photo', blob).then(function (r) {
    if (r.blocked) { if (state.photo && state.photo.pid === pid) { state.photo.blocked = r.blocked; save(); T.mod = { cat: r.blocked }; refreshMod(true); refreshAction(); } return null; }
    state.photoRemote = state.photoRemote || {}; state.photoRemote[pid] = r.id; save(); return r.id;
  }, function (e) { console.warn('[photo upload]', e); return null; });
  return T.photoUp[pid];
}
function checkPhoto(pid) {
  if (LIVE) return;   // checked by /api/photo
  if (!AI || !AI.limits) return;
  AI.limits().then(function (l) {
    if (!l || !l.images) return null;
    return photoBlob(pid).then(function (b) {
      return AI.json('This photo was uploaded to be turned into a T-shirt print. Answer two questions about what it shows.\n' +
        'hate: hate symbols or messages (swastika or other Nazi or white-supremacist symbols, racist slogans or gestures)?\n' +
        'explicit: nudity or sexual content?\nReply with only JSON: {"hate": true or false, "explicit": true or false}', { images: [b], modelTier: 'quick' });
    });
  }).then(function (r) {
    if (!r || !state.photo || state.photo.pid !== pid) return;
    var cat = r.hate === true ? 'hate' : r.explicit === true ? 'nsfw' : null;
    if (!cat) return;
    state.photo.blocked = cat; save(); T.mod = { cat: cat }; refreshMod(true); refreshAction();
  }, function () { /* check unavailable: the server re-checks at order time (see launch plan) */ });
}
function pickPhoto() { var i = $('#photo-input') || $('#photo-input-h'); if (i) i.click(); }

/* Submit Create */
function submitCreate() {
  if (T.creating) return;
  if (state.tries.left <= 0) return;
  if (!canCreate()) { announce(state.mode === 'photo' ? 'Add a photo to continue' : 'Tell the story in a few words to continue'); return; }
  var flag = (state.mode === 'words' ? detectMod(state.idea) : detectMod(state.photo.name || '')) || detectMod(effCap().text);
  if (flag) { T.mod = { cat: flag }; refreshMod(true); return; }
  T.mod = null; refreshMod(false);
  var input = currentInput(), sig = JSON.stringify([input.source, input.text, input.style, input.subject, input.thumb ? 1 : 0]);
  if (state.mode === 'photo' && state.aiStyle === 'asis' && input.photoId) {   // print the photo as it is: no drawing, no try used
    var set = { id: state.nextSetId++, input: { source: 'photo', asis: true, text: '', photoId: input.photoId, thumb: input.thumb, style: 'original', subject: 'photo' }, designs: [{ src: 'photo:' + input.photoId + ':original:1' }] };
    state.sets.unshift(set); state.selected = { setId: set.id, i: 0 }; save(); nav('shirt'); return;
  }
  if (AI && (state.mode === 'words' || input.photoId)) {   // real drawing, both starts, same styles: straight to the 3 designs
    if (!AI_STYLES[state.aiStyle]) state.aiStyle = 'flatcolour';
    input = state.mode === 'words' ? { source: 'words', ai: true, text: state.idea.trim(), style: state.aiStyle, subject: 'ai', capText: effCap().text.trim() }
      : { source: 'photo', ai: true, text: '', photoId: input.photoId, thumb: input.thumb, style: state.aiStyle, subject: 'ai', who: state.who || '', capText: effCap().text.trim() };
    save(); startAiGen(input); nav('designs'); return;
  }
  nav('looks'); return;   // story or photo = inspiration: browse every look first (free), then draw 3
  T.creating = true; refreshAction();
  setTimeout(function () {
    T.creating = false;
    if (!(T.gen && T.gen.status === 'generating' && T.gen.sig === sig)) startGen(input, sig);
    nav('designs');
  }, 350);
}

/* ---------- 2a Pick a look (photo as inspiration) ----------
   Every look drawn from the same photo, side by side. Browsing is free; picking one draws 3 versions and uses a try. */
function looksFor() {
  var words = state.mode === 'words', pid = !words && state.photo && state.photo.pid && photoData(state.photo.pid) ? state.photo.pid : null;
  if (!words && !pid) return Object.keys(CONFIG.styles).map(function (k) { return { k: k, src: designSrc(k, 'dog') }; });   // photo the browser can't read: samples
  var subj = words ? matchSubject(state.idea) : null;
  var keys = CONFIG.lookFamilies.filter(function (f) { return pid || !f.photoOnly; }).reduce(function (a, f) { return a.concat(f.looks); }, []);
  return keys.map(function (k) { return { k: k, src: pid ? 'photo:' + pid + ':' + k + ':1' : (CONFIG.styles[k] ? designSrc(k, subj, 1) : 'art:' + subj + ':' + k + ':1') }; });
}
SCREENS.looks = function () {
  var list = looksFor(), n = list.length, noTries = state.tries.left <= 0, fam = T.lookFam || 'all';
  var words = { 4: 'four', 8: 'eight', 10: 'ten', 11: 'eleven', 13: 'thirteen' }[n] || n, story = state.mode === 'words';
  var famOf = function (k) { var f = CONFIG.lookFamilies.filter(function (x) { return x.looks.indexOf(k) > -1; })[0]; return f ? f.k : 'cartoon'; };
  var tabs = n > 4 ? '<fieldset><legend class="sr-only">Show</legend><div class="segmented look-fams">' + [{ k: 'all', name: 'All' }].concat(CONFIG.lookFamilies.filter(function (f) { return !story || !f.photoOnly; })).map(function (f, i) {
    return '<div class="segmented__item"><input class="segmented__input" type="radio" name="lookfam" id="lookfam-' + i + '" value="' + f.k + '"' + (fam === f.k ? ' checked' : '') + '><label class="segmented__label" for="lookfam-' + i + '">' + f.name + '</label></div>';
  }).join('') + '</div></fieldset>' : '';
  var cards = list.map(function (l) {
    var s = styleInfo(l.k);
    return '<li data-fam="' + famOf(l.k) + '"' + (fam !== 'all' && famOf(l.k) !== fam ? ' hidden' : '') + '><button class="look-card' + (state.style === l.k ? ' is-last' : '') + '" type="button" data-action="pick-look" data-style="' + l.k + '"' + (noTries ? ' aria-haspopup="dialog"' : '') + ' aria-describedby="looks-cost">' +
      '<img class="look-card__img" ' + artSrc(l.src) + ' alt="" width="400" height="400"><span class="look-card__name">' + s.name + '</span><span class="look-card__desc">' + s.desc + '</span>' +
      '<span class="look-card__go" aria-hidden="true">Draw 3 like this →</span></button></li>';
  }).join('');
  var thumb = state.photo && state.photo.thumb ? '<img class="input-summary__thumb" src="' + state.photo.thumb + '" alt="">' : '<span class="input-summary__thumb input-summary__thumb--ph">' + icon('photo') + '</span>';
  var idea = state.idea.trim(), cap = effCap().text.trim();
  var summary = story ? '<div class="input-summary"><p><span class="t-muted">Your story: "' + esc(idea.length > 40 ? idea.slice(0, 40) + '…' : idea) + '"</span> · <a class="link" href="#/create">Change the story</a></p></div>'
    : '<div class="input-summary">' + thumb + '<p><span class="t-muted">Your photo</span> · <a class="link" href="#/create">Change photo</a></p></div>';
  var note = story ? 'In this test the looks restyle a sample drawing, not your story. The real shop draws your story with AI.'
    : (state.photo && state.photo.pid ? 'In this test the looks are simple filters on your device, not the real AI. Nothing is uploaded.' : 'In this test we show sample designs, so these won\'t be made from your photo.');
  return '<main id="main"><div class="page page--wide stack--lg"><div class="page-head"><h1 tabindex="-1">Your ' + (story ? 'story' : 'photo') + ', ' + words + ' ways</h1>' +
    '<p class="page-head__sub">' + (story ? 'Pick the style you like' : 'Your photo is the starting point. Pick the style you like') + ' and we\'ll draw 3 versions of it.</p></div>' +
    summary + (cap ? '<p class="t-small">Words on the tee: <strong>' + esc(cap) + '</strong> (you\'ll choose the lettering on your tee)</p>' : '') +
    '<p class="t-muted t-small">' + note + '</p>' +
    tabs + '<ul class="look-grid" role="list">' + cards + '</ul>' +
    '<p class="t-small" id="looks-cost">' + (noTries ? 'Looking is free. You\'ve used your free tries, so drawing 3 versions needs 5 more.' : 'Looking is free. Drawing 3 versions uses 1 try. <strong>' + (state.tries.left === 1 ? '1 try left' : state.tries.left + ' tries left') + '</strong>') + '</p></div></main>';
};

/* ---------- 3 Your designs ---------- */
function cancelGen() { if (T.gen) { (T.gen.timers || []).forEach(clearTimeout); if (T.gen.ctl) T.gen.ctl.abort(); } T.gen = null; }
function startGen(input, sig) {
  if (input.ai && AI) return startAiGen(input);
  cancelGen();
  var g = T.gen = { status: 'generating', input: input, sig: sig || JSON.stringify([input.source, input.text, input.style, input.subject, input.thumb ? 1 : 0]), timers: [] };
  var mode = state.demo.nextGen; state.demo.nextGen = null; save();
  var after = function (ms, fn) { g.timers.push(setTimeout(function () { if (T.gen === g) fn(); }, ms)); };
  var say = function (id, html) { if (cur === 'designs') { var e = $(id); if (e) e.innerHTML = html; } };
  if (mode === 'error') after(2200, function () { g.status = 'error'; if (cur === 'designs') render({ keepScroll: true, focus: '#gen-error' }); });
  else {
    var ms = CONFIG.gen.minMs + Math.random() * (CONFIG.gen.maxMs - CONFIG.gen.minMs);
    if (mode === 'slow') {
      after(1500, function () { say('#gen-10s', "Still drawing. Nothing's lost."); });
      after(3000, function () { g.slow = true; say('#gen-slow', slowNotice()); });
      ms = 12000;
    }
    after(ms, function () { finishGen(g); });
  }
  announce('Drawing 3 designs. This usually takes about 20 seconds.');
}
function finishGen(g) {
  state.tries.left = Math.max(0, state.tries.left - 1);
  state.sets.unshift(makeSet(g.input)); state.selected = { setId: state.sets[0].id, i: 0 }; T.gen = null; save();
  if (cur === 'designs') { render({ keepScroll: true, focus: 'h1' }); announce('3 designs ready'); }
  else if (cur === 'create') refreshAction();
}
function slowNotice() {
  return '<div class="notice notice--info"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p>This is taking longer than usual. Nothing\'s lost. You can keep waiting, or go back and change something. It won\'t use a try.</p><div class="row"><button class="btn btn--secondary" type="button" data-action="gen-back">Go back and change something</button></div></div></div>';
}
function cardHtml(set, i, earlier) {
  var d = set.designs[i], sel = state.selected && state.selected.setId === set.id && state.selected.i === i;
  return '<div class="result-card"><label class="option"><input class="option__input" type="radio" name="pick" value="' + set.id + ':' + i + '"' + (sel ? ' checked' : '') + '><span class="option__body">' +
    '<img class="option__thumb" ' + artSrc(d.src) + ' alt="' + esc(designAlt(set, i, earlier)) + '" width="400" height="400"><span class="result-card__meta"><span class="option__title">Design ' + (i + 1) + ' of ' + set.designs.length + '</span><span class="option__mark">' + icon('tick', true) + ' Selected</span></span></span></label>' +
    '<button class="btn btn--secondary result-card__enlarge" type="button" data-action="enlarge" data-set="' + set.id + '" data-i="' + i + '">' + icon('expand', true) + 'View larger<span class="sr-only">, design ' + (i + 1) + '</span></button></div>';
}
function earlierHtml(sets) {
  if (!sets.length) return '';
  var cards = sets.map(function (s) { return s.designs.map(function (d, i) { return cardHtml(s, i, true); }).join(''); }).join('');
  return '<section aria-labelledby="earlier-title" class="stack"><h2 id="earlier-title">Earlier designs</h2><fieldset class="option-group" aria-labelledby="earlier-title"><div class="results results--earlier">' + cards + '</div></fieldset></section>';
}
SCREENS.designs = function () {
  var g = T.gen;
  if (g && g.status === 'generating' && g.ai) {
    var live = [0, 1, 2].map(function (n) {
      var r = g.results[n];
      return '<div class="result-card result-card--skeleton gen-card"><div class="option"><span class="option__body"><span class="gen-card__slot' + (r ? ' is-done' : '') + '" id="gen-card-' + n + '">' +
        (r ? '<img class="option__thumb" src="' + r + '" alt="">' : '<span class="option__thumb' + (r === false ? ' gen-card__fail">Couldn\'t draw this one' : '">') + '</span>') +
        '</span><span class="result-card__meta"><span class="option__title t-muted">Design ' + (n + 1) + '</span></span></span></div></div>';
    }).join('');
    return '<main id="main"><div class="page page--wide stack--lg"><div class="page-head page-head--scene">' + scene('generating') + '<div class="page-head__text"><h1 tabindex="-1">Drawing your designs</h1><p>Claude is drawing 3 versions of your ' + (g.input.source === 'photo' ? 'photo' : 'description') + '. Each one appears here as it\'s finished, usually within 1 to 2 minutes.</p><p class="t-muted" id="gen-count" role="status">' + g.done + ' of 3 drawn</p></div></div>' +
      summaryHtml(g.input) + '<div class="progress progress--indeterminate"><div class="progress__track"><div class="progress__bar"></div></div></div>' +
      '<div class="results">' + live + '</div>' +
      '<button class="btn btn--text pi0" type="button" data-action="gen-cancel">Cancel</button>' + earlierHtml(state.sets) + '</div></main>';
  }
  if (g && g.status === 'generating') {
    var sk = [1, 2, 3].map(function (n) { return '<div class="result-card result-card--skeleton"><div class="option"><span class="option__body"><span class="option__thumb"></span><span class="result-card__meta"><span class="option__title t-muted">Design ' + n + ' of 3</span></span></span></div></div>'; }).join('');
    return '<main id="main"><div class="page page--wide stack--lg"><div class="page-head page-head--scene">' + scene('generating') + '<div class="page-head__text"><h1 tabindex="-1">Drawing your designs</h1><p>Drawing it up: 3 versions. This usually takes about 20 seconds.</p><p class="t-muted" id="gen-10s" role="status"></p></div></div>' +
      summaryHtml(g.input) + '<div class="progress progress--indeterminate"><div class="progress__track"><div class="progress__bar"></div></div></div>' +
      '<div id="gen-slow" role="status">' + (g.slow ? slowNotice() : '') + '</div>' +
      '<div class="results" aria-hidden="true">' + sk + '</div>' +
      '<button class="btn btn--text pi0" type="button" data-action="gen-cancel">Cancel</button>' + earlierHtml(state.sets) + '</div></main>';
  }
  if (g && g.status === 'error') {
    return '<main id="main"><div class="page page--wide stack--lg"><h1 tabindex="-1">Your designs</h1>' + summaryHtml(g.input) +
      scene('something-went-wrong', 'scene--sm') +
      '<div class="notice notice--error" role="alert" tabindex="-1" id="gen-error"><span class="notice__icon">' + icon('stop') + '</span><div class="notice__body"><p class="notice__title">That one\'s on us</p><p>' + (g.ai ? esc(aiErrCopy(g.errCode)) + (g.errCode ? ' <span class="t-small t-muted">(Code: ' + esc(g.errCode) + (g.errMsg && g.errCode === 'browser_error' ? ': ' + esc(g.errMsg.slice(0, 120)) : '') + ')</span>' : ' <span class="t-small t-muted">(Code: none)</span>') : 'We couldn\'t draw your designs. Your photo, story and look are saved, and this didn\'t use a try.') + '</p><div class="row"><button class="btn btn--primary" type="button" data-action="gen-retry">Try again</button><a class="btn btn--text" href="#/create">Change the photo, words or style</a></div></div></div>' +
      earlierHtml(state.sets) + '</div></main>';
  }
  if (!state.sets.length) {
    return '<main id="main"><div class="page stack--lg"><h1 tabindex="-1">No designs yet</h1><p>Tell us the story or add a photo, and we\'ll draw 3 designs.</p><a class="btn btn--primary" href="#/create">Print the joke</a></div></main>';
  }
  var set = state.sets[0], t = state.tries;
  var cards = set.designs.map(function (d, i) { return cardHtml(set, i, false); }).join('');
  var again;
  if (t.left > 0) again = '<button class="btn btn--secondary" type="button" data-action="gen-again" aria-describedby="again-hint again-tries">Try again</button><p class="t-small t-muted" id="again-hint">Makes 3 new designs in the same style. Uses 1 try.</p><p class="t-small" id="again-tries"><strong>' + triesText() + '</strong></p>';
  else if (!t.unlocked) again = '<button class="btn btn--secondary" type="button" aria-haspopup="dialog" data-action="open-unlock" data-ctx="designs" aria-describedby="last-note">Try again</button>' + scene('limit-reached', 'scene--sm') + '<div class="notice notice--info" id="last-note"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p>That was your last free try. Add your email to get 5 more.</p></div></div>';
  else again = scene('limit-reached', 'scene--sm') + '<div class="notice notice--info" role="status"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p>That\'s all your tries for today. You can still order any design here, and you\'ll get more tries tomorrow or after your order.</p></div></div>';
  var sel = !!getSelected();
  return '<main id="main"><form id="use-form" class="page page--wide stack--lg" data-form="use" novalidate><div class="page-head"><h1 id="designs-title" tabindex="-1">Pick one</h1><p>Tap a design to choose it. You\'ll see it on your product next.</p></div>' +
    summaryHtml(set.input) + (set.input.source === 'photo' && !set.input.ai && !set.input.asis ? '<p class="t-muted">' + (set.input.photoId ? 'In this test your photo is redrawn by simple filters on your device, not the real AI. Nothing is uploaded.' : 'In this test we show sample designs, so these won\'t be made from your photo.') + '</p>' : '') +
    '<fieldset class="option-group" aria-labelledby="designs-title"><div class="results">' + cards + '</div></fieldset>' +
    '<div class="again">' + again + (set.input.ai ? '' : '<a class="btn btn--text pi0" href="#/looks">Try another look</a>') + '<a class="btn btn--text pi0" href="#/create">' + (set.input.source === 'photo' ? 'Change image' : 'Change your description, photo or style') + '</a></div>' +
    earlierHtml(state.sets.slice(1)) + '</form>' +
    '<div class="sticky-bar"><div class="sticky-bar__inner sticky-bar__inner--wide"><div><button class="btn btn--primary btn--block" id="use-btn" type="submit" form="use-form"' + (sel ? '' : ' aria-disabled="true" aria-describedby="use-reason"') + '>Use this design</button>' +
    '<p class="btn__reason" id="use-reason"' + (sel ? ' hidden' : '') + '>Choose a design to continue</p></div></div></div></main>';
};

/* ---------- 4 Your T-shirt ---------- */
function allowedColours() { var st = getSelected() && getSelected().style, ls = st === 'lineart' || !!(AI_STYLES[st] && AI_STYLES[st].lightOnly), pc = prodOf(state.shirt.product).colours; var list = CONFIG.colours.filter(function (c) { return !pc || pc.indexOf(c.name) > -1; }), light = list.filter(function (c) { return CONFIG.lineArtColours.indexOf(c.name) > -1; });
  return ls && light.length ? light : list; }
function colourSoldOut(n) { return state.demo.stock && CONFIG.stock.soldOutColours.indexOf(n) > -1; }
function sizeSoldOut(colour, size) { return state.demo.stock && (CONFIG.stock.soldOutSizes[colour] || []).indexOf(size) > -1; }
function normaliseShirt() {
  var ok = allowedColours().filter(function (c) { return !colourSoldOut(c.name); });
  if (!ok.some(function (c) { return c.name === state.shirt.colour; })) state.shirt.colour = ok.length ? ok[0].name : 'White';
  if (state.shirt.size && sizeSoldOut(state.shirt.colour, state.shirt.size)) state.shirt.size = null;
  if (getSelected() && (getSelected().style === 'lineart' || (AI_STYLES[getSelected().style] || {}).lightOnly) && !state.shirt.lineChecked) { state.shirt.lineChecked = 1; if (state.shirt.colour === 'White' && !colourSoldOut('Natural')) state.shirt.colour = 'Natural'; }
}
function tplColours() {
  var s = state.shirt, items = allowedColours().map(function (c, i) {
    var out = colourSoldOut(c.name);
    return '<div class="segmented__item' + (out ? ' is-soldout' : '') + '"><input class="segmented__input" type="radio" name="colour" id="colour-' + i + '" value="' + c.name + '"' + (s.colour === c.name ? ' checked' : '') + (out ? ' disabled' : '') + '><label class="segmented__label" for="colour-' + i + '"><span class="swatch" style="--swatch:' + c.hex + '"></span><span><span class="segmented__name">' + c.name + '</span>' + (out ? ', sold out' : '') + '</span></label></div>';
  }).join('');
  var lst = getSelected() && getSelected().style, line = lst === 'lineart' || !!(AI_STYLES[lst] && AI_STYLES[lst].lightOnly);
  return '<fieldset' + (line ? ' aria-describedby="colour-note"' : '') + '><legend class="option-group__legend" id="colour-legend">Colour: ' + s.colour + '</legend><div class="segmented">' + items + '</div>' +
    (line ? '<p class="t-small t-muted" id="colour-note" >This style is drawn in black ink, so it\'s printed on light colours to keep every line clear.</p>' : '') + '</fieldset>';
}
function tplSize() {
  var s = state.shirt, items = CONFIG.sizes.map(function (z, i) {
    var out = sizeSoldOut(s.colour, z);
    return '<div class="segmented__item' + (out ? ' is-soldout' : '') + '"><input class="segmented__input" type="radio" name="size" id="size-' + i + '" value="' + z + '"' + (s.size === z ? ' checked' : '') + (out ? ' disabled' : '') + '><label class="segmented__label" for="size-' + i + '"><span class="segmented__name">' + z + '</span>' + (out ? '<span class="segmented__sold">Sold out</span>' : '') + '</label></div>';
  }).join('');
  var notes = '';
  CONFIG.sizes.forEach(function (z) { if (sizeSoldOut(s.colour, z)) notes += '<div class="notice notice--info"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p>' + z + ', sold out in ' + s.colour + '. Available in ' + (CONFIG.stock.altColours[z] || 'other colours') + '.</p></div></div>'; });
  if (T.sizeNote) notes += '<div class="notice notice--warning" role="status"><span class="notice__icon">' + icon('warn') + '</span><div class="notice__body"><p>' + esc(T.sizeNote.size) + ' isn\'t available in ' + esc(T.sizeNote.colour) + ', so we\'ve cleared it. Choose another size, or go back to ' + esc(T.sizeNote.prev) + '.</p></div></div>';
  return '<fieldset id="size-group" tabindex="-1"' + (T.sizeErr ? ' aria-describedby="size-err"' : '') + '><legend class="option-group__legend">Size (unisex)</legend>' + (T.sizeErr ? '<p class="field__error" id="size-err">Choose a size</p>' : '') +
    '<div class="segmented">' + items + '</div><p class="t-small t-muted mt-2">Unisex, regular fit. Between sizes? Go up one.</p><p><a class="link" href="#/size-guide" data-action="info-sheet" data-sheet="size">Size guide</a></p></fieldset>' + notes;
}
function tplNeedBy() {
  var nb = state.shirt.needBy, r = nb.result, err = r && r.kind === 'err';
  var fs = '<fieldset class="stack--sm' + (err ? ' field--error' : '') + '" aria-describedby="nb-hint' + (err ? ' nb-err' : '') + '"><legend class="field__label">Date you need it by</legend><span class="field__hint" id="nb-hint">For example, 7 3 2027 (three boxes: Day, Month, Year)</span>' +
    (err ? '<p class="field__error" id="nb-err">Enter a real date from today onwards, like 7 3 2027</p>' : '') +
    '<div class="date-input"><div class="field"><label class="field__label" for="nb-day">Day</label><input class="field__control" id="nb-day" data-nb="d" inputmode="numeric" maxlength="2" autocomplete="off" value="' + esc(nb.d) + '"' + (err ? ' aria-invalid="true"' : '') + '></div>' +
    '<div class="field"><label class="field__label" for="nb-month">Month</label><input class="field__control" id="nb-month" data-nb="m" inputmode="numeric" maxlength="2" autocomplete="off" value="' + esc(nb.m) + '"' + (err ? ' aria-invalid="true"' : '') + '></div>' +
    '<div class="field"><label class="field__label" for="nb-year">Year</label><input class="field__control date-input__year" id="nb-year" data-nb="y" inputmode="numeric" maxlength="4" autocomplete="off" value="' + esc(nb.y) + '"' + (err ? ' aria-invalid="true"' : '') + '></div></div></fieldset>' +
    '<button class="btn btn--secondary" type="button" data-action="check-date">Check date</button><div id="needby-result">';
  if (r && r.kind === 'ok') fs += '<div class="notice notice--success" role="status" id="nb-msg" tabindex="-1"><span class="notice__icon">' + icon('tick') + '</span><div class="notice__body"><p>It should arrive by ' + ARRIVES_TXT + ', in time for ' + r.date + '. Delivery dates are estimates, so leave a day or two spare if it\'s for a big day.</p></div></div>';
  if (r && r.kind === 'late') fs += '<div class="notice notice--warning" id="nb-msg" tabindex="-1"><span class="notice__icon">' + icon('warn') + '</span><div class="notice__body"><p class="notice__title">It won\'t arrive by ' + r.date + '</p><p>The earliest we can get it to you is ' + ARRIVES_TXT + '. If you still want it, save the preview and send it to them on the day.</p><div class="stack--sm"><button class="btn btn--secondary" type="button" data-action="add-to-basket">Order anyway, estimated ' + ARRIVES_TXT + '</button><div class="row row--tight"><button class="btn btn--text" type="button" data-action="change-date">Change date</button><button class="btn btn--text" type="button" data-action="not-in-test">Save the preview</button></div></div></div></div>';
  return fs + '</div>';
}
function tplProducts() {
  return '<fieldset><legend class="option-group__legend">Print it on</legend><div class="products">' + Object.keys(CONFIG.products).map(function (k, i) {
    var pr = CONFIG.products[k];
    return '<label class="product-opt" for="product-' + i + '"><input class="product-opt__input" type="radio" name="product" id="product-' + i + '" value="' + k + '"' + (state.shirt.product === k ? ' checked' : '') + '>' +
      '<svg class="product-opt__icon" viewBox="0 0 600 640" aria-hidden="true" focusable="false"><use href="#' + pr.symbol + '"/></svg><span class="product-opt__name">' + pr.name + '</span><span class="product-opt__price">£' + money(pr.price) + '</span></label>';
  }).join('') + '</div></fieldset>';
}
SCREENS.shirt = function () {
  if (!CONFIG.products[state.shirt.product]) state.shirt.product = 'tee';
  normaliseShirt(); save();
  var sel = getSelected(), s = state.shirt, nb = s.needBy, pr = prodOf(s.product);
  if (!pr.chest) s.placement = 'front';
  return '<main id="main"><form id="shirt-form" class="page page--wide" data-form="shirt" novalidate><div class="shirt-layout">' +
    '<div class="shirt-layout__title">' + (sel.set.input.asis ? '<a class="back-link link" href="#/create">' + icon('back', true) + 'Change photo or style</a>' : '<a class="back-link link" href="#/designs">' + icon('back', true) + 'Back to your designs</a>') + '<h1 tabindex="-1">Your ' + pr.noun + '</h1><p class="page-head__sub">Check the print. Check the date. Nothing\'s charged yet.</p></div>' +
    '<div class="shirt-layout__preview"><div class="mockup mockup--preview" id="mockup">' + shirtArt(s.colour, s.placement, sel.src, 'id="shirt-art" style="transform:scale(' + sizeScale() + ')"', null, effCap(), s.product) + '</div></div>' +
    '<div class="shirt-layout__options stack--lg">' + tplProducts() + '<div class="price-block">' +
      '<p class="price-row"><span class="price-row__amount">£' + money(pr.price) + '</span><span class="price-row__note">including UK delivery</span></p>' +
      '<p><span class="badge-date">' + icon('van', true) + 'Estimated arrival ' + ARRIVES_TXT + '</span></p><p class="t-small t-muted">If you order by 2pm today. Tracked UK delivery. Printed to order, so dates are our best estimate' + (IS_PEAK ? ', with extra time added for the busy season' : '') + '.</p>' +
      '<button class="btn btn--text pi0" type="button" id="needby-toggle" data-action="toggle-needby" aria-expanded="' + !!nb.open + '" aria-controls="needby">' + icon('calendar', true) + 'Need it by a certain day?</button>' +
      '<div id="needby" class="stack"' + (nb.open ? '' : ' hidden') + '>' + tplNeedBy() + '</div></div>' +
    '<div id="colour-region">' + tplColours() + '</div>' +
    (pr.chest ? '<fieldset><legend class="option-group__legend">Where it goes</legend><div class="segmented">' +
      '<div class="segmented__item"><input class="segmented__input" type="radio" name="placement" id="placement-0" value="front"' + (s.placement === 'front' ? ' checked' : '') + '><label class="segmented__label" for="placement-0">Front</label></div>' +
      '<div class="segmented__item"><input class="segmented__input" type="radio" name="placement" id="placement-1" value="chest"' + (s.placement === 'chest' ? ' checked' : '') + '><label class="segmented__label" for="placement-1">Small, on the chest</label></div></div></fieldset>' : '') +
    tplCaption() +
    (pr.sizes ? '<div id="size-region" class="stack">' + tplSize() + '</div>' : '') +
    '<p class="t-small t-muted">' + pr.note + '</p>' +
    '<div class="stack--sm buy-confirm"><p class="policy">' + C.policy + '</p>' + tplApprove() + '</div>' +
    '<div class="sticky-bar"><div class="sticky-bar__inner"><button class="btn btn--primary btn--block" id="add-btn" type="submit">Add to bag</button></div></div>' +
    '</div></div></form></main>';
};
function tplApprove() {
  return '<div id="approve-region"' + (T.approveErr ? ' class="field--error"' : '') + '>' + (T.approveErr ? '<p class="field__error" id="approve-err">Tick to confirm you\'ve checked the preview</p>' : '') +
    '<label class="check approve"><input class="check__input" type="checkbox" id="approve"' + (T.approved ? ' checked' : '') + (T.approveErr ? ' aria-describedby="approve-err" aria-invalid="true"' : '') + '> <span>I\'ve checked the preview, including the spelling. It\'s printed exactly as shown.</span></label></div>';
}
function tplCaption() {
  var c = getCap(), left = CONFIG.capMax - c.text.length;
  var fonts = Object.keys(CONFIG.capFonts).map(function (k, i) {
    var f = CONFIG.capFonts[k];
    return '<div class="segmented__item"><input class="segmented__input" type="radio" name="capfont" id="capfont-' + i + '" value="' + k + '"' + (c.font === k ? ' checked' : '') + '><label class="segmented__label cap-font" for="capfont-' + i + '" style="font-family:' + esc(f.family) + (f.weight ? ';font-weight:' + f.weight : '') + '">' + (f.up ? f.name.toUpperCase() : f.name) + '</label></div>';
  }).join('');
  var pos = [['below', 'Below the design'], ['above', 'Above the design']].map(function (p, i) {
    return '<div class="segmented__item"><input class="segmented__input" type="radio" name="cappos" id="cappos-' + i + '" value="' + p[0] + '"' + (c.pos === p[0] ? ' checked' : '') + '><label class="segmented__label" for="cappos-' + i + '">' + p[1] + '</label></div>';
  }).join('');
  var toggle = [['no', 'No text'], ['yes', 'Add text']].map(function (o, i) {
    var on = (o[0] === 'yes') === !!c.show;
    return '<div class="segmented__item"><input class="segmented__input" type="radio" name="captoggle" id="captoggle-s' + i + '" value="' + o[0] + '"' + (on ? ' checked' : '') + '><label class="segmented__label" for="captoggle-s' + i + '">' + o[1] + '</label></div>';
  }).join('');
  return '<fieldset class="stack--sm cap-group" aria-describedby="cap-hint"><legend class="option-group__legend">Text on it</legend>' +
    '<p class="field__hint" id="cap-hint">Just the design, or add a line only your lot will get. Printed in the same ink as the design.</p>' +
    '<div class="segmented cap-toggle">' + toggle + '</div>' +
    (T.capMod ? '<div class="notice notice--moderation" role="alert" id="cap-mod" tabindex="-1"><span class="notice__icon">' + icon('stop') + '</span><div class="notice__body"><p class="notice__title">' + C.mod[T.capMod].h + '</p><p>' + C.mod[T.capMod].b + '</p></div></div>' : '') +
    '<div class="stack--sm" id="cap-fields"' + (c.show ? '' : ' hidden') + '><div class="field"><label class="field__label" for="cap-text">Your words</label><input class="field__control" id="cap-text" type="text" maxlength="' + CONFIG.capMax + '" autocomplete="off" placeholder="Four days. One fork." value="' + esc(c.text) + '" aria-describedby="cap-counter">' +
    '<span class="field__counter" id="cap-counter">' + (left <= 0 ? 'You\'ve reached ' + CONFIG.capMax + ' characters' : left + ' characters left') + '</span></div>' +
    '<fieldset><legend class="field__label">Lettering</legend><div class="segmented cap-fonts">' + fonts + '</div></fieldset>' +
    '<fieldset><legend class="field__label">Where the words go</legend><div class="segmented">' + pos + '</div></fieldset></div></fieldset>';
}
function updateCaption() {
  var s = state.shirt, m = $('#mockup'); if (!m || !getSelected()) return;
  m.innerHTML = shirtArt(s.colour, s.placement, getSelected().src, 'id="shirt-art" style="transform:scale(' + sizeScale() + ')"', null, effCap(), s.product);
  var left = CONFIG.capMax - getCap().text.length, ct = $('#cap-counter'); if (ct) ct.textContent = left <= 0 ? "You've reached " + CONFIG.capMax + ' characters' : left + ' characters left';
}
var SIZE_SCALE = { S: 0.92, M: 0.96, L: 1, XL: 1.04, XXL: 1.08 };
function sizeScale() { return prodOf(state.shirt.product).sizes ? SIZE_SCALE[state.shirt.size] || 1 : 1; }
function updateMockup() {
  var s = state.shirt; updateCaption(); var art = $('#shirt-art'); if (!art) return;
  art.style.setProperty('--shirt', colourHex(s.colour)); art.classList.toggle('shirt-art--dark', DARK_TEES.indexOf(s.colour) > -1);
  var im = art.querySelector('.shirt-art__design'); if (im && getSelected()) setArtSrc(im, getSelected().src, s.colour); art.style.transform = 'scale(' + sizeScale() + ')'; art.classList.toggle('shirt-art--chest', s.placement === 'chest');
  var label = s.colour + ' ' + prodOf(s.product).noun + ' with your design on the ' + (s.placement === 'chest' ? 'chest' : 'front'); art.setAttribute('aria-label', label);
  var lg = $('#colour-legend'); if (lg) lg.textContent = 'Colour: ' + s.colour;
  announce(s.colour + ' ' + prodOf(s.product).noun + ', design on ' + (s.placement === 'chest' ? 'chest' : 'front'));
}
/* Claude checks the caption for hate (slurs, coded phrases) before it's printed. Quick tier, cached per text, fails open. */
T.capOk = {};
function checkCaptionHate(text) {
  if (!AI || !text) return Promise.resolve(false);
  if (T.capOk[text] !== undefined) return Promise.resolve(T.capOk[text] === false);
  if (LIVE) return api('/api/check-caption', { text: text }).then(function (r) { var bad = !!r.hate; T.capOk[text] = !bad; return bad; }, function () { return false; });   // checked again at checkout
  return AI.json('A customer wants these words printed on a T-shirt: "' + text.replace(/"/g, "'") + '"\n\nIs it hateful: racist, Nazi or white-supremacist, a slur, or demeaning a group for race, religion, ethnicity, nationality, disability, sex, gender or sexuality (including coded numbers and dog whistles)? Swearing, rude jokes and insults aimed at a friend are fine.\nReply with only JSON: {"hate": true} or {"hate": false}', { modelTier: 'quick' })
    .then(function (r) { var bad = !!(r && r.hate === true); T.capOk[text] = !bad; return bad; }, function () { return false; });
}
function addToBasket() {
  var s = state.shirt, cm = detectMod(effCap().text);
  T.capMod = cm || null;
  var capTxt = effCap().text.trim();
  if (!cm && capTxt && AI && T.capOk[capTxt] === undefined) {
    var b0 = $('#add-btn'); if (b0.getAttribute('aria-busy') === 'true') return;
    b0.setAttribute('aria-busy', 'true'); b0.innerHTML = '<span class="btn__spinner" aria-hidden="true"></span>Checking your words…';
    checkCaptionHate(capTxt).then(function (bad) {
      if (bad) T.capOk[capTxt] = false;
      var b1 = $('#add-btn'); if (b1) { b1.removeAttribute('aria-busy'); b1.textContent = 'Add to bag'; }
      if (cur === 'shirt') addToBasket();
    });
    return;
  }
  if (!cm && capTxt && T.capOk[capTxt] === false) { cm = T.capMod = 'hate'; }
  if (cm) { var g0 = $('.cap-group'); if (g0) g0.outerHTML = tplCaption(); var n0 = $('#cap-mod'); if (n0) { n0.scrollIntoView({ block: 'center' }); n0.focus(); } return; }
  if (prodOf(s.product).sizes && !s.size) { T.sizeErr = true; $('#size-region').innerHTML = tplSize(); var g = $('#size-group'); g.scrollIntoView({ block: 'center' }); g.focus(); announce('Choose a size'); return; }
  if (!T.approved) { T.approveErr = true; var ar = $('#approve-region'); if (ar) { ar.outerHTML = tplApprove(); var ab = $('#approve'); ab.scrollIntoView({ block: 'center' }); ab.focus(); } announce('Tick to confirm you\'ve checked the preview'); return; }
  var btn = $('#add-btn'); if (btn.getAttribute('aria-busy') === 'true') return;
  btn.setAttribute('aria-busy', 'true'); btn.innerHTML = '<span class="btn__spinner" aria-hidden="true"></span>Adding…';
  var sel = getSelected();
  setTimeout(function () {
    var cap = effCap(), pr = prodOf(s.product); addItem({ product: s.product, src: sel.src, alt: sel.alt, colour: s.colour, placement: pr.chest ? s.placement : 'front', size: pr.sizes ? s.size : null, cap: cap.text.trim() ? { text: cap.text.trim(), font: cap.font, pos: cap.pos } : null,
      approvedAt: new Date().toISOString(), desc: [sel.set.input.text, sel.set.input.source === 'photo' && state.photo ? state.photo.name : ''].join(' ').trim(), review: reviewFlag([sel.set.input.text, cap.text, sel.set.input.source === 'photo' && state.photo ? state.photo.name : ''].join(' ')) });
    getCap().show = false; T.approved = false; save();   // the next design starts without words
    T.justAdded = true; T.bump = true; nav('basket');
  }, 600);
}
function addItem(it) {
  var found = state.basket.filter(function (b) { return (b.product || 'tee') === (it.product || 'tee') && b.src === it.src && b.colour === it.colour && b.placement === it.placement && b.size === it.size && JSON.stringify(b.cap || null) === JSON.stringify(it.cap || null); })[0];
  if (found) found.qty = Math.min(CONFIG.maxQty, found.qty + 1);
  else state.basket.push({ id: state.nextItemId++, product: it.product || 'tee', src: it.src, alt: it.alt, colour: it.colour, placement: it.placement, size: it.size, cap: it.cap || null, review: it.review || null, desc: it.desc || '', approvedAt: it.approvedAt || null, qty: 1 });
  save();
}
function checkDate() {
  var nb = state.shirt.needBy, d = +nb.d, m = +nb.m, y = +nb.y;
  var valid = /^\d{1,2}$/.test(nb.d) && /^\d{1,2}$/.test(nb.m) && /^\d{4}$/.test(nb.y) && m >= 1 && m <= 12 && d >= 1;
  if (valid) { var dt = new Date(Date.UTC(y, m - 1, d)); valid = dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d; }
  var o = { y: y, m: m, d: d };
  if (!valid || ymd(o) < ymd(CONFIG.today)) nb.result = { kind: 'err' };
  else nb.result = { kind: ymd(o) >= ymd(ARRIVES) ? 'ok' : 'late', date: fmtDate(o) };
  save();
  $('#needby').innerHTML = tplNeedBy();
  if (nb.result.kind === 'err') $('#nb-day').focus(); else $('#nb-msg').focus();
}

/* ---------- 5 Basket ---------- */
function lineItem(b) {
  var title = itemTitle(b), pr = prodOf(b.product);
  var sizes = CONFIG.sizes.map(function (z, i) { return '<div class="segmented__item"><input class="segmented__input" type="radio" name="addsize-' + b.id + '" id="addsize-' + b.id + '-' + i + '" value="' + z + '"><label class="segmented__label" for="addsize-' + b.id + '-' + i + '">' + z + '</label></div>'; }).join('');
  return '<article class="line-item" data-id="' + b.id + '">' + shirtArt(b.colour, b.placement, b.src, '', null, b.cap, b.product) + '<div class="line-item__body"><h2 class="line-item__title">' + esc(title) + '</h2>' +
    '<p class="line-item__price">£' + money(priceOf(b)) + '</p><p class="date-line">' + icon('van', true) + 'Estimated arrival ' + ARRIVES_TXT + '</p>' +
    '<div class="row"><span class="t-small t-muted" id="qty-label-' + b.id + '">Quantity</span><div class="stepper" role="group" aria-labelledby="qty-label-' + b.id + '">' +
      '<button class="btn btn--secondary qty-btn" type="button" aria-label="Decrease quantity" data-action="qty-dec" data-id="' + b.id + '"' + (b.qty <= 1 ? ' aria-disabled="true"' : '') + ' >−</button>' +
      '<output class="stepper__value">' + b.qty + '</output>' +
      '<button class="btn btn--secondary qty-btn" type="button" aria-label="Increase quantity" data-action="qty-inc" data-id="' + b.id + '"' + (b.qty >= CONFIG.maxQty ? ' aria-disabled="true"' : '') + ' >+</button></div></div>' +
    '<div class="line-item__actions"><button class="btn btn--text" type="button" data-action="remove" data-id="' + b.id + '">Remove<span class="sr-only"> ' + esc(pr.noun + ', ' + b.colour + (pr.sizes ? ', size ' + b.size : '')) + '</span></button>' +
    (pr.sizes ? '<button class="btn btn--text" type="button" data-action="toggle-addsize" data-id="' + b.id + '" aria-expanded="false" aria-controls="addsize-' + b.id + '">Add another size</button>' : '') + '</div></div></article>' +
    (pr.sizes ? '' : '<!--') + '<div class="addsize" id="addsize-' + b.id + '" hidden><p class="t-muted">Ordering for the group? Same design and colour, any size.</p><fieldset><legend class="option-group__legend">Size</legend><div class="segmented">' + sizes + '</div><p class="field__error" id="addsize-err-' + b.id + '" hidden>Choose a size</p></fieldset><button class="btn btn--secondary" type="button" data-action="add-size" data-id="' + b.id + '">Add this size</button></div>' + (pr.sizes ? '' : '-->');
}
SCREENS.basket = function () {
  var items = state.basket, total = basketTotal();
  var removed = T.removed ? '<div class="line-item line-item--removed" role="status"><p>' + esc(prodOf(T.removed.item.product).name) + ' removed.</p><button class="btn btn--secondary" type="button" id="undo-btn" data-action="undo">Undo</button></div>' : '';
  var added = T.justAdded ? '<div class="notice notice--success" role="status" id="added" tabindex="-1" data-autofocus><span class="notice__icon">' + icon('tick') + '</span><div class="notice__body"><p>Added to bag.</p></div></div>' : '';
  if (!items.length) {
    return '<main id="main" class="page page--wide stack--lg"><h1 tabindex="-1">Your bag</h1>' + removed +
      '<div class="stack empty-state">' + scene('empty-basket') + '<h2>Your bag is empty</h2><p>Make something from an idea or a photo.</p><a class="btn btn--primary" href="#/create" data-action="new-design">Make yours</a></div></main>';
  }
  return '<main id="main" class="page page--wide stack--lg"><h1 tabindex="-1">Your bag</h1>' + added +
    '<div class="two-col"><div class="two-col__main stack">' + removed + items.map(lineItem).join('') + '<p><a class="link" href="#/create" data-action="new-design">Make another design</a></p></div>' +
    '<aside class="two-col__aside card summary-card" aria-label="Order total"><p>UK delivery: included</p><p class="price-row price-row--total"><span class="price-row__amount">Total: £' + money(total) + '</span></p>' +
    '<p><span class="badge-date">' + icon('van', true) + 'Estimated arrival ' + ARRIVES_TXT + '</span></p><p class="policy">' + C.policy + '</p></aside>' +
    (T.checkoutErr ? '<div class="notice notice--error" role="alert" id="checkout-err" tabindex="-1"><span class="notice__icon">' + icon('warn') + '</span><div class="notice__body"><p>' + esc(T.checkoutErr) + '</p></div></div>' : '') +
    '<div class="sticky-bar"><div class="sticky-bar__inner">' + (LIVE ? '<button class="btn btn--primary btn--block" type="button" id="checkout-btn" data-action="live-checkout">Go to checkout</button>' : '<a class="btn btn--primary btn--block" href="#/checkout">Go to checkout</a>') + '</div></div></div></main>';
};
function findItem(id) { for (var i = 0; i < state.basket.length; i++) if (state.basket[i].id === +id) return i; return -1; }

/* ---------- 6 Checkout ---------- */
function fieldErr(id) { return T.errors && T.errors[id] ? T.errors[id] : null; }
function field(id, label, opts) {
  opts = opts || {}; var co = state.checkout, err = fieldErr(id), val = co[opts.key || id];
  var desc = [opts.hint ? id + '-hint' : '', err ? id + '-err' : ''].join(' ').trim();
  return '<div class="field' + (err ? ' field--error' : '') + '"' + (opts.wrap || '') + '><label class="field__label" for="' + id + '">' + label + '</label>' + (opts.hint ? '<span class="field__hint" id="' + id + '-hint">' + opts.hint + '</span>' : '') +
    '<input class="field__control" id="' + id + '" data-co="' + (opts.key || id) + '" type="' + (opts.type || 'text') + '"' + (opts.ac ? ' autocomplete="' + opts.ac + '"' : '') + (opts.im ? ' inputmode="' + opts.im + '"' : '') + (opts.style ? ' style="' + opts.style + '"' : '') +
    (desc ? ' aria-describedby="' + desc + '"' : '') + (err ? ' aria-invalid="true"' : '') + ' value="' + esc(val) + '">' + (err ? '<span class="field__error" id="' + id + '-err">' + err + '</span>' : '') + '</div>';
}
function tplAddr() {
  var co = state.checkout, err = fieldErr('postcode'), out = '';
  out += '<div class="inline-field"><div class="field' + (err ? ' field--error' : '') + '"><label class="field__label" for="postcode">Postcode</label><input class="field__control field__control--upper" id="postcode" data-co="postcode" type="text" autocomplete="shipping postal-code" ' + (err ? ' aria-invalid="true" aria-describedby="postcode-err"' : '') + ' value="' + esc(co.postcode) + '">' + (err ? '<span class="field__error" id="postcode-err">' + err + '</span>' : '') + '</div><button class="btn btn--secondary" type="button" data-action="find-address">Find address</button></div>';
  if (co.lookup) {
    out += '<div class="field"><label class="field__label" for="addr-list">Choose an address</label><select class="field__control field__control--select" id="addr-list">' +
      CONFIG.addresses.map(function (a) { return '<option value="' + esc(a) + '"' + (co.line1 === a ? ' selected' : '') + '>' + esc(a + ', ' + CONFIG.addressTown) + '</option>'; }).join('') + '</select></div>';
  }
  if (!co.manual) out += '<button class="btn btn--text pi0" type="button" id="manual-btn" data-action="manual">Enter address manually</button>';
  else out += '<div id="manual" class="stack">' + field('line1', 'Address line 1', { ac: 'shipping address-line1' }) + field('line2', 'Address line 2 (optional)', { ac: 'shipping address-line2' }) + field('town', 'Town or city', { ac: 'shipping address-level2' }) + '</div>';
  return out;
}
SCREENS.checkout = function () {
  var co = state.checkout, items = state.basket, total = basketTotal(), errs = T.errors ? Object.keys(T.errors) : [];
  var order = ['email', 'name', 'rname', 'postcode', 'line1', 'town', 'card', 'expiry', 'cvc'];
  var summary = '';
  if (errs.length) {
    var lis = order.filter(function (k) { return T.errors[k]; }).map(function (k) { return '<li><a href="#' + k + '" data-action="goto-field" data-field="' + k + '">' + T.errors[k] + '</a></li>'; }).join('');
    summary = '<div class="error-summary" role="alert" tabindex="-1" id="err-summary"><p class="error-summary__title">There\'s a problem with ' + errs.length + (errs.length === 1 ? ' detail' : ' details') + '</p><ul class="error-summary__list">' + lis + '</ul></div>';
  }
  var payErr = '';
  if (T.payError) payErr = '<div class="error-summary pay-error" role="alert" tabindex="-1" id="pay-error"><p class="error-summary__title">' + (T.payError === 'declined' ? "Your bank declined the payment. You haven't been charged. Try again, or use a different card." : "We couldn't take payment because the connection dropped. You haven't been charged and your details are saved. Try again.") + '</p></div>';
  var lineItems = items.map(function (b) {
    return '<article class="line-item">' + shirtArt(b.colour, b.placement, b.src, '', null, b.cap, b.product) + '<div class="line-item__body"><h2 class="line-item__title">' + esc(itemTitle(b) + (b.qty > 1 ? ' (× ' + b.qty + ')' : '')) + '</h2><p class="line-item__price">£' + money(priceOf(b)) + '</p><p class="date-line">' + icon('van', true) + 'Estimated arrival ' + ARRIVES_TXT + '</p></div></article>';
  }).join('');
  var else_ = co.recipient === 'else';
  var recErr = fieldErr(else_ ? 'rname' : 'name');
  return '<main id="main" class="page page--wide stack--lg"><div class="page-head"><h1 tabindex="-1">Checkout</h1></div>' +
    '<div class="notice notice--info"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p>This is a test. You won\'t be charged and nothing will be sent. <strong>Don\'t enter real card details:</strong> use 4242 4242 4242 4242, any future date and any 3 digits.</p></div></div>' +
    '<div class="two-col"><aside class="two-col__aside card checkout-summary" aria-label="Order summary"><details class="order-summary" id="order-summary"><summary>Show order summary · £' + money(total) + '</summary><div class="summary-card">' + lineItems + '<p>UK delivery: included</p><p class="price-row price-row--total"><span class="price-row__amount">Total: £' + money(total) + '</span></p></div></details></aside>' +
    '<form id="checkout-form" class="two-col__main stack--lg" data-form="checkout" novalidate>' + summary + payErr +
    '<div class="stack--sm"><div class="express"><button class="btn btn--secondary" type="button" data-action="express" aria-describedby="express-na">Apple Pay<span class="express__na">Not in this test</span></button><button class="btn btn--secondary" type="button" data-action="express" aria-describedby="express-na">Google Pay<span class="express__na">Not in this test</span></button></div>' +
    '<div id="express-na" role="status" hidden><div class="notice notice--info"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p>Apple Pay and Google Pay aren\'t part of this test. Pay by card instead.</p></div></div></div></div>' +
    field('email', 'Email address', { type: 'email', ac: 'email', hint: 'For your order confirmation and tracking.' }) +
    '<fieldset class="stack"><legend class="option-group__legend">Who\'s it going to?</legend><div class="segmented">' +
      '<div class="segmented__item"><input class="segmented__input" type="radio" name="recipient" id="recipient-0" value="me"' + (else_ ? '' : ' checked') + '><label class="segmented__label" for="recipient-0">Me</label></div>' +
      '<div class="segmented__item"><input class="segmented__input" type="radio" name="recipient" id="recipient-1" value="else"' + (else_ ? ' checked' : '') + '><label class="segmented__label" for="recipient-1">Someone else</label></div></div>' +
      '<div id="recipient-me-fields"' + (else_ ? ' hidden' : '') + '>' + field('name', 'Full name', { ac: 'name' }) + '</div>' +
      '<div id="recipient-other" class="stack"' + (else_ ? '' : ' hidden') + '>' + field('rname', 'Their full name', { ac: 'shipping name' }) + '<p class="t-muted">We\'ll send it straight to them. Prices aren\'t shown on the delivery note.</p>' + tplNote() + '</div></fieldset>' +
    '<div class="stack" id="addr-region">' + tplAddr() + '</div>' +
    '<section class="stack" aria-labelledby="pay-title"><h2 id="pay-title">Payment</h2>' + field('card', 'Card number', { ac: 'cc-number', im: 'numeric' }) +
      '<div class="row row--top"><div class="col-half">' + field('expiry', 'Expiry date (MM/YY)', { ac: 'cc-exp', im: 'numeric' }) + '</div><div class="col-half">' + field('cvc', 'Security code', { ac: 'cc-csc', im: 'numeric', hint: 'The last 3 digits on the back of your card' }) + '</div></div>' +
      '<label class="check"><input class="check__input" type="checkbox" data-co="billing"' + (co.billing ? ' checked' : '') + '> <span>Billing address is the same as delivery</span></label></section>' +
    '<div class="stack"><p><span class="badge-date">' + icon('van', true) + 'Estimated arrival ' + ARRIVES_TXT + '</span></p><p class="policy">' + C.policy + '</p><p class="t-muted">By paying, you agree to our <a href="#/terms" data-action="info-sheet" data-sheet="terms">terms</a>, including that your photo or story is yours to use.</p>' +
    '<button class="btn btn--primary btn--block" id="pay-btn" type="submit">Pay £' + money(total) + '</button></div></form></div></main>';
};
/* Note for them (checkout.note.*): optional, only for "Someone else", never validated as required */
function noteLeft() { return 200 - String(state.checkout.note || '').length; }
function tplNote() {
  return '<div class="field"><label class="field__label" for="note">Add a note for them (optional)</label><span class="field__hint" id="note-hint">Printed on the delivery note. Up to 200 characters. Leave it blank and the joke can speak for itself.</span>' +
    '<textarea class="field__control field__control--note" id="note" data-co="note" maxlength="200" rows="3" aria-describedby="note-hint note-counter">' + esc(state.checkout.note || '') + '</textarea><span class="field__counter" id="note-counter">' + noteLeft() + ' characters left</span></div>';
}
/* Keep the summary open on desktop (as the UI does) */
function syncSummary() { var d = $('#order-summary'); if (d && window.matchMedia('(min-width: 48em)').matches) d.open = true; }
function validateCheckout() {
  var co = state.checkout, e = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(co.email.trim())) e.email = 'Enter an email address like name@example.com';
  if (co.recipient === 'else') { if (!co.rname.trim()) e.rname = "Enter the name of the person it's going to"; }
  else if (!co.name.trim()) e.name = 'Enter the full name for delivery';
  if (!/^[A-Za-z]{1,2}\d[A-Za-z\d]? ?\d[A-Za-z]{2}$/.test(co.postcode.trim())) e.postcode = 'Enter a UK postcode, like SW1A 1AA';
  if (!co.line1.trim()) e.line1 = 'Enter the first line of the address';
  if (!co.town.trim()) e.town = 'Enter the town or city';
  if (!/^\d{16}$/.test(co.card.replace(/\s/g, ''))) e.card = 'Enter the 16-digit number on the front of your card';
  var m = co.expiry.trim().match(/^(0[1-9]|1[0-2])\s*\/?\s*(\d{2})$/);
  if (!m) e.expiry = 'Enter the expiry date as MM/YY';
  else if ((2000 + +m[2]) * 100 + +m[1] < CONFIG.today.y * 100 + CONFIG.today.m) e.expiry = 'This card has expired. Use a different card.';
  if (!/^\d{3}$/.test(co.cvc.trim())) e.cvc = 'Enter the 3-digit security code';
  return e;
}
function pay() {
  if (T.paying) return;
  var e = validateCheckout();
  T.payError = null;
  if (Object.keys(e).length) {
    if (e.line1 || e.town) state.checkout.manual = true;
    T.errors = e; save(); refresh('#err-summary'); syncSummary(); return;
  }
  T.errors = null; T.paying = true;
  var btn = $('#pay-btn'); btn.setAttribute('aria-busy', 'true'); btn.innerHTML = '<span class="btn__spinner" aria-hidden="true"></span>Processing payment…'; announce('Processing payment');
  var outcome = state.demo.nextPay; state.demo.nextPay = null; save();
  setTimeout(function () {
    T.paying = false;
    if (outcome === 'declined' || outcome === 'network') {
      T.payError = outcome; if (outcome === 'declined') state.checkout.card = ''; save(); refresh('#pay-error'); syncSummary(); return;
    }
    var co = state.checkout, total = basketTotal();
    state.order = { number: CONFIG.orderNo, items: state.basket.slice(), total: total, email: co.email.trim(), to: co.recipient === 'else' ? co.rname.trim() : co.name.trim(), postcode: co.postcode.trim().toUpperCase() };
    CARD_KEYS.forEach(function (k) { state.checkout[k] = ''; });   // forget card details once the (mock) payment is done
    state.basket = []; state.justOrdered = true; save(); nav('confirmed');
  }, 1500);
}

/* ---------- 7 Confirmed ---------- */
SCREENS.confirmed = function () {
  var o = state.order;
  var items = o.items.map(function (b) {
    return '<div class="line-item line-item--flat">' + shirtArt(b.colour, b.placement, b.src, '', null, b.cap, b.product) + '<div class="line-item__body"><p class="t-small t-muted">' + esc(itemTitle(b) + (b.qty > 1 ? ' (× ' + b.qty + ')' : '')) + '</p><p class="t-small">£' + money(priceOf(b)) + ', including UK delivery</p></div></div>';
  }).join('');
  /* confirm.date.mega is visual only; the H1 carries the date for screen readers */
  return '<main id="main" class="page page--wide stack--lg confirm"><div class="confirm-hero">' + scene('order-confirmed', 'confirm-hero__art') +
    '<p class="t-display confirm-hero__date" aria-hidden="true">' + ARRIVES_TXT + '</p><h1 tabindex="-1" class="confirm-hero__title">Ordered. Estimated arrival ' + ARRIVES_TXT + '.</h1><p>Thanks for your order. We\'re getting it printed.</p></div><div class="confirm__body stack--lg">' +
    '<section class="card stack" aria-label="Your order"><p class="t-num"><strong>Order number: ' + esc(o.number) + '</strong></p>' + items + '<p><span class="badge-date">' + icon('van', true) + 'Estimated arrival ' + ARRIVES_TXT + '</span></p>' + (o.to ? '<p>Going to: ' + esc(o.to) + (o.postcode ? ', ' + esc(o.postcode) : '') + '</p>' : '') + '</section>' +
    '<div class="stack">' + (LIVE ? '<p>' + (o.email ? 'Your receipt is on its way to ' + esc(o.email) + '.' : 'Your receipt is on its way by email.') + ' We send it to print straight away, so we can\'t change it after this. Questions? Email <a class="link" href="mailto:' + CONFIG.contact + '">' + CONFIG.contact + '</a> with your order number.</p>' : '<p>We\'ve sent a confirmation to ' + esc(o.email) + '. We\'ll email tracking when it ships.</p><p>Need to change something? Reply to that email within 1 hour.</p>') + '</div>' +
    '<div class="notice notice--info"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p class="policy">' + C.policy + '</p></div></div>' +
    '<div class="actions"><a class="btn btn--primary" href="#/create" data-action="new-design">Make another design</a>' + (LIVE ? '' : '<button class="btn btn--secondary" type="button" data-action="not-in-test">Save the preview</button>') + '</div></div></main>';
};

/* =====================================================================
   Overlays: Get more tries sheet (O1) and View larger
   ===================================================================== */
var overlayTrigger = null;
function openOverlay(html, trigger) {
  overlayTrigger = trigger || document.activeElement;
  $('#overlay').innerHTML = '<div class="sheet-backdrop" data-backdrop>' + html + '</div>';
  $('#app').inert = true;
}
function closeOverlay(restore) {
  var o = $('#overlay'); if (!o.firstChild) return;
  o.innerHTML = ''; $('#app').inert = false;
  if (restore !== false && overlayTrigger && document.body.contains(overlayTrigger)) overlayTrigger.focus();
  else if (restore !== false) { var h = $('h1', view()); if (h) h.focus(); }
  overlayTrigger = null; T.unlock = null;
}
function tplUnlock() {
  var u = T.unlock, err = u.err === 'invalid';
  return '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="unlock-h"><div class="sheet__header"><h2 id="unlock-h" tabindex="-1">Get 5 more tries, free</h2><button class="sheet__close" type="button" aria-label="Close" data-action="close-overlay">' + icon('close') + '</button></div>' +
    '<form class="stack" data-form="unlock" novalidate><p>Add your email and we\'ll unlock 5 more tries straight away. Your designs so far stay here.</p>' +
    (u.err === 'used' ? '<div class="notice notice--info" role="alert" tabindex="-1" id="unlock-used"><span class="notice__icon">' + icon('info') + '</span><div class="notice__body"><p>This email has already unlocked extra tries. You can still order any design you\'ve made.</p></div></div>' : '') +
    '<div class="field' + (err ? ' field--error' : '') + '"><label class="field__label" for="unlock-email">Email address</label><input class="field__control" id="unlock-email" type="email" autocomplete="email" value="' + esc(u.email) + '"' + (err ? ' aria-invalid="true" aria-describedby="unlock-err"' : '') + '>' + (err ? '<span class="field__error" id="unlock-err">Enter an email address like name@example.com</span>' : '') + '</div>' +
    '<p class="t-muted">We\'ll only email you about your designs. No marketing unless you ask for it. <a class="link" href="#/" data-action="info-sheet" data-sheet="privacy">Read our privacy notice</a></p>' +
    (u.busy ? '<button class="btn btn--primary btn--block" type="button" aria-busy="true"><span class="btn__spinner" aria-hidden="true"></span>Unlocking…</button>' : '<button class="btn btn--primary btn--block" type="submit">Unlock 5 more tries</button>') +
    '<button class="btn btn--text btn--block" type="button" data-action="close-overlay">Not now</button></form></div>';
}
function openUnlock(ctx, trigger) {
  T.unlock = { email: '', err: null, busy: false, ctx: ctx };
  openOverlay(tplUnlock(), trigger); $('#unlock-h').focus();
}
function renderUnlock(focusSel) {
  var bd = $('#overlay .sheet-backdrop'); if (!bd) return;
  bd.innerHTML = tplUnlock(); var f = $(focusSel); if (f) f.focus();
}
function submitUnlock() {
  var u = T.unlock; if (!u || u.busy) return;
  u.email = $('#unlock-email').value.trim(); u.err = null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email)) { u.err = 'invalid'; renderUnlock('#unlock-email'); return; }
  if (!LIVE && (u.email.toLowerCase() === CONFIG.usedEmail || state.usedEmails.indexOf(u.email.toLowerCase()) > -1)) { u.err = 'used'; renderUnlock('#unlock-used'); return; }
  u.busy = true; renderUnlock('#overlay .btn--primary'); announce('Unlocking…');
  (LIVE ? api('/api/tries', { email: u.email }) : new Promise(function (r) { setTimeout(r, 900); })).then(function (t) {
    var ctx = u.ctx, email = u.email.toLowerCase();
    if (LIVE) { state.tries.left = t.left; state.tries.unlocked = true; } else { state.tries.left += CONFIG.extraTries; state.tries.unlocked = true; state.usedEmails.push(email); }
    save();
    closeOverlay(false);
    toast('5 more tries added. Drawing your next designs.', 'success'); announce('5 more tries added');
    if (ctx === 'looks' && T.lookPending) { state.style = T.lookPending; T.lookPending = null; save(); startGen(currentInput()); nav('designs'); }
    else if (ctx === 'designs' && state.sets.length) { startGen(state.sets[0].input); nav('designs'); }
    else if (cur === 'create') { refreshAction(); if (canCreate()) submitCreate(); }
    else refresh('h1');
  }, function (e) { u.busy = false; u.err = e && e.code === 'used' ? 'used' : 'invalid'; renderUnlock(u.err === 'used' ? '#unlock-used' : '#unlock-email'); });
}

/* =====================================================================
   Events (all delegated)
   ===================================================================== */
var ACTIONS = {
  'skip': function () { var m = $('#main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus(); } },
  'not-in-test': function () { toast('Not in this test'); },
  'live-checkout': function () { liveCheckout(); },
  'goto-section': function (el) {
    var go = function () { var t = document.getElementById(el.dataset.section); if (!t) return; var h = t.querySelector('h2'); t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); if (h) h.focus({ preventScroll: true }); };
    if (cur !== '') { history.pushState(null, '', '#/'); render({ focus: null }); }
    go();
  },
  'info-sheet': function (el) {
    var txt = { policy: "Our promise: If your order is printed wrong or arrives damaged, send us a photo within 30 days and we'll reprint it or refund you. No need to send it back.\nEverything is made just for you, so we can't take change-of-mind returns.",
      terms: "Terms (short version): Your design is printed once, for you, and isn't shown or sold to anyone else.\nYou confirm you have the right to use any photo you upload, and that the people in it are happy to be printed.\nNo hate: we don't print racist, Nazi or discriminatory words or images.\nNo explicit photos of real people, and nothing that harasses, threatens or humiliates a real person. Rude jokes about your mates are fine.\nWe may check a design before printing and cancel and refund any order that breaks these terms.\nThe full terms will be reviewed by a lawyer before launch.",
      privacy: "How we handle your photos: Your photo is used only to make your designs and print your order.\nIn this test, Claude takes one look at it to check for hate symbols or explicit content, and the looks are made in your browser. In the real shop, it's sent securely to that check, our drawing service and our printer, and to no one else.\nPhotos you don't order with are deleted within 7 days. Photos and print files from an order are deleted 30 days after it's sent to print.\nWe don't use your photos to train AI, and we never share or sell them.\nWant something deleted sooner? Email hello@hadtobethere.co.uk and we'll do it within 7 days.\nThe full privacy notice will be reviewed by a lawyer before launch.",
      delivery: 'Delivery: UK only, included in the £' + money(CONFIG.price) + '. Every item is printed to order, and the date on your bag is the date we can promise in this prototype.',
      contact: "Contact: hello@hadtobethere.co.uk. That address isn't live yet, so in this test nothing is sent.",
      size: 'Size guide: Unisex, regular fit. Chest S 36–38", M 38–40", L 40–42", XL 42–44", XXL 44–46". Between sizes? Go up one.' }[el.dataset.sheet];
    if (LIVE) txt = ({
      terms: "Terms (short version): Your design is printed once, for you, and isn't shown or sold to anyone else.\nYou confirm you have the right to use any photo you upload, and that the people in it are happy to be printed.\nNo hate: we don't print racist, Nazi or discriminatory words or images.\nNo explicit photos of real people, and nothing that harasses, threatens or humiliates a real person. Rude jokes about your mates are fine.\nWe may check a design before printing and cancel and refund any order that breaks these terms.\nItems are made to order, so the 14-day change-of-mind return doesn't apply. Faulty or misprinted items are reprinted or refunded.\nPayments are taken by Stripe. We never see your card details.",
      privacy: "How we handle your photos: Your photo is used only to make your designs and print your order.\nWho sees it: Anthropic (Claude) draws your designs and checks photos and words for hate or explicit content; Teemill prints and posts your order; Stripe takes payment; Vercel hosts the shop and stores files. No one else.\nPhotos you don't order with are deleted within 7 days. Photos, designs and print files from an order are deleted 30 days after it's sent to print.\nWe don't use your photos to train AI, and we never share or sell them.\nThe shop sets one cookie to count your free tries. No tracking or advertising cookies.\nWant something deleted sooner? Email " + CONFIG.contact + " and we'll do it within 7 days.",
      contact: 'Contact: ' + CONFIG.contact + '. Include your order number if you have one.'
    })[el.dataset.sheet] || txt;
    if (LIVE && el.dataset.sheet === 'delivery') txt = 'Delivery: UK only, included in the price. Every item is printed to order, so the arrival date is an estimate.';
    var i = txt.indexOf(': ');
    openOverlay('<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="info-h"><div class="sheet__header"><h2 id="info-h" tabindex="-1">' + esc(txt.slice(0, i)) + '</h2><button class="sheet__close" type="button" aria-label="Close" data-action="close-overlay">' + icon('close') + '</button></div><div class="stack--sm">' + txt.slice(i + 2).split('\n').map(function (pp) { return '<p>' + esc(pp) + '</p>'; }).join('') + '</div><button class="btn btn--secondary btn--block mt-4" type="button" data-action="close-overlay">Close</button></div>', el);
    $('#info-h').focus();
  },
  'pick-photo': function () { pickPhoto(); },
  'remove-photo': function () { state.photo = null; T.mod = null; T.upMsg = null; clearMod(); save(); refreshUpload('#photo-input'); announce('Photo removed'); },
  'use-anyway': function () { state.photo.status = 'accepted'; save(); refreshUpload(); announce('Photo added'); },
  'retry-upload': function () { startUpload({ name: state.photo.name, thumb: state.photo.thumb, pid: state.photo.pid }); },
  'cancel-upload': function () { clearInterval(T.upTimer); T.upload = null; refreshUpload(state.photo ? null : '#photo-input'); announce('Upload cancelled'); },
  'focus-idea': function () { var t = $('#idea'); if (t) t.focus(); },
  'chip': function (el) { var t = $('#idea'); t.value = el.dataset.fill; state.idea = t.value; save(); clearMod(); t.focus(); updateCounter(); refreshActionIfChanged(); },
  'open-unlock': function (el) { openUnlock(el.dataset.ctx, el); },
  'close-overlay': function () { closeOverlay(true); },
  'gen-cancel': function () { cancelGen(); nav('create'); },
  'gen-back': function () { nav('create'); },
  'gen-retry': function () { startGen(T.gen.input); render({ keepScroll: true, focus: 'h1' }); },
  'pick-look': function (el) {
    if (state.tries.left <= 0) { if (!state.tries.unlocked) { T.lookPending = el.dataset.style; openUnlock('looks', el); } else announce("That's all your tries for today"); return; }
    state.style = el.dataset.style; save();
    startGen(currentInput()); nav('designs');
  },
  'gen-again': function () { startGen(state.sets[0].input); render({ focus: 'h1' }); },
  'enlarge': function (el) {
    var set = findSet(+el.dataset.set), i = +el.dataset.i, earlier = set !== state.sets[0];
    openOverlay('<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="lb-h"><div class="sheet__header"><h2 id="lb-h" tabindex="-1">Design ' + (i + 1) + ' of 3</h2><button class="sheet__close" type="button" aria-label="Close" data-action="close-overlay">' + icon('close') + '</button></div><img class="lightbox__img" ' + artSrc(set.designs[i].src) + ' alt="' + esc(designAlt(set, i, earlier)) + '"></div>', el);
    $('#lb-h').focus();
  },
  'toggle-needby': function (el) {
    var nb = state.shirt.needBy; nb.open = !nb.open; save();
    el.setAttribute('aria-expanded', String(nb.open)); $('#needby').hidden = !nb.open;
    if (nb.open) $('#nb-day').focus();
  },
  'check-date': function () { checkDate(); },
  'change-date': function () { $('#nb-day').focus(); },
  'add-to-basket': function () { addToBasket(); },
  'qty-inc': function (el) { var i = findItem(el.dataset.id); if (i < 0) return; var b = state.basket[i]; if (b.qty >= CONFIG.maxQty) return; b.qty++; save(); refresh('[data-action="qty-inc"][data-id="' + b.id + '"]'); announce('Quantity: ' + b.qty + '. Total: £' + money(basketTotal())); },
  'qty-dec': function (el) { var i = findItem(el.dataset.id); if (i < 0) return; var b = state.basket[i]; if (b.qty <= 1) return; b.qty--; save(); refresh('[data-action="qty-dec"][data-id="' + b.id + '"]'); announce('Quantity: ' + b.qty + '. Total: £' + money(basketTotal())); },
  'remove': function (el) {
    var i = findItem(el.dataset.id); if (i < 0) return;
    T.removed = { item: state.basket.splice(i, 1)[0], index: i }; save(); refresh('#undo-btn'); announce(prodOf(T.removed.item.product).name + ' removed. Undo available.');
  },
  'undo': function () {
    if (!T.removed) return; state.basket.splice(T.removed.index, 0, T.removed.item); var id = T.removed.item.id; T.removed = null; save();
    refresh('[data-action="remove"][data-id="' + id + '"]'); announce('Put back in your bag');
  },
  'toggle-addsize': function (el) {
    var p = $('#addsize-' + el.dataset.id), open = el.getAttribute('aria-expanded') === 'true';
    el.setAttribute('aria-expanded', String(!open)); p.hidden = open;
    if (!open) { var f = $('input', p); if (f) f.focus(); }
  },
  'add-size': function (el) {
    var id = el.dataset.id, ch = $('input[name="addsize-' + id + '"]:checked'), err = $('#addsize-err-' + id);
    if (!ch) { err.hidden = false; $('input', err.closest('fieldset')).focus(); return; }
    var b = state.basket[findItem(id)];
    addItem({ src: b.src, alt: b.alt, colour: b.colour, placement: b.placement, size: ch.value, product: b.product, cap: b.cap });
    T.justAdded = true; refresh('#added'); announce('Added to bag.');
  },
  'occasion': function (el) {
    var o = OCCASIONS[el.dataset.occ]; if (!o) return;
    state.occ = el.dataset.occ; state.mode = o.mode; state.who = o.who || ''; state.aiStyle = o.style; state.selected = null; T.mod = null;
    if (o.mode === 'words') state.idea = o.idea;
    if (o.product) state.shirt.product = o.product;
    save(); nav('create');
  },
  'new-design': function () { state.occ = ''; state.who = ''; getCap().show = false; state.idea = ''; state.photo = null; state.selected = null; state.justOrdered = false; state.shirt.size = null; state.shirt.needBy = { open: false, d: '', m: '', y: '', result: null }; T.mod = null; T.upMsg = null; save(); },
  'goto-field': function (el) { var f = document.getElementById(el.dataset.field); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } },
  'express': function () { var n = $('#express-na'); n.hidden = false; announce("Apple Pay and Google Pay aren't part of this test. Pay by card instead."); },
  'find-address': function () {
    var co = state.checkout, pc = co.postcode.trim().toUpperCase(); T.errors = T.errors || {}; delete T.errors.postcode;
    var valid = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/.test(pc);
    if (!valid) T.errors.postcode = 'Enter a UK postcode, like SW1A 1AA';
    else if (pc.replace(/\s/g, '') !== CONFIG.fakePostcode.replace(/\s/g, '')) T.errors.postcode = "We couldn't find that postcode. Check it, or enter the address manually.";
    co.lookup = !T.errors.postcode;
    if (co.lookup) { co.line1 = CONFIG.addresses[0]; co.town = CONFIG.addressTown; co.manual = true; }
    if (!Object.keys(T.errors).length) T.errors = null;
    save(); $('#addr-region').innerHTML = tplAddr();
    $(co.lookup ? '#addr-list' : '#postcode').focus();
    announce(co.lookup ? CONFIG.addresses.length + ' addresses found' : (T.errors && T.errors.postcode));
  },
  'manual': function () { state.checkout.manual = true; save(); $('#addr-region').innerHTML = tplAddr(); $('#line1').focus(); }
};

document.addEventListener('click', function (e) {
  var bd = e.target.closest && e.target.closest('[data-backdrop]');
  if (bd && e.target === bd) { closeOverlay(true); return; }
  var el = e.target.closest('[data-action]'); if (!el) return;
  if (el.getAttribute('aria-disabled') === 'true' && el.dataset.action.indexOf('qty') === 0) { e.preventDefault(); return; }
  var a = el.dataset.action;
  if (a.indexOf('demo-') === 0) { e.preventDefault(); demoAction(a.slice(5)); return; }
  if (!ACTIONS[a]) return;
  if (el.tagName !== 'A' || a === 'skip' || a === 'not-in-test' || a === 'info-sheet' || a === 'goto-field' || a === 'goto-section' || a === 'occasion') e.preventDefault();
  ACTIONS[a](el, e);
});

document.addEventListener('submit', function (e) {
  var f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  var k = f.dataset.form;
  if (k === 'create') submitCreate();
  else if (k === 'use') { if (getSelected()) nav('shirt'); }
  else if (k === 'shirt') addToBasket();
  else if (k === 'checkout') pay();
  else if (k === 'unlock') submitUnlock();
});

function updateCounter() {
  var left = 300 - state.idea.length, c = $('#idea-counter'); if (c) c.textContent = left <= 0 ? "You've reached 300 characters" : left + ' characters left';
  if (left === 20 || left === 0) announce(left === 0 ? "You've reached 300 characters" : '20 characters left');
}
function refreshActionIfChanged() { var key = canCreate() + '|' + state.mode + '|' + state.tries.left + '|' + T.creating; if (key !== T.lastOk) refreshAction(); }

document.addEventListener('input', function (e) {
  var t = e.target;
  if (t.id === 'cap-create') { getCap().text = t.value.slice(0, CONFIG.capMax); save(); return; }
  if (t.id === 'cap-text') { getCap().text = t.value.slice(0, CONFIG.capMax); save(); updateCaption(); if (T.capMod && !detectMod(t.value)) { T.capMod = null; var nm = $('#cap-mod'); if (nm) nm.remove(); } return; }
  if (t.id === 'idea') { state.idea = t.value; save(); clearMod(); updateCounter(); refreshActionIfChanged(); return; }
  if (t.dataset && t.dataset.co) {
    var k = t.dataset.co, v = t.type === 'checkbox' ? t.checked : t.value;
    if (k === 'card') { v = v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 '); t.value = v; }
    if (k === 'expiry') { v = v.replace(/[^\d/]/g, ''); if (/^\d{3,}$/.test(v)) v = v.slice(0, 2) + '/' + v.slice(2, 4); t.value = v; }
    if (k === 'cvc') { v = v.replace(/\D/g, '').slice(0, 3); t.value = v; }
    state.checkout[k] = v; save();
    if (k === 'note') { var nc = $('#note-counter'), nl = noteLeft(); if (nc) nc.textContent = nl + ' characters left'; if (nl === 20 || nl === 0) announce(nl + ' characters left'); }
    return;
  }
  if (t.dataset && t.dataset.nb) { state.shirt.needBy[t.dataset.nb] = t.value.replace(/\D/g, ''); save(); }
});

document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.type === 'file') { var f = t.files && t.files[0]; if (f) handleFile(f); t.value = ''; return; }
  if (t.name === 'who') {   // who's in the photo: tips change to match (only shown before a photo is added)
    state.who = t.value; save();
    var tipsEl = $('.photo-tips'); if (tipsEl) tipsEl.outerHTML = tplPhotoTips();
    return;
  }
  if (t.name === 'mode') {
    state.mode = t.value; save(); T.upMsg = null; clearMod();
    $('#panel-photo').hidden = state.mode !== 'photo'; $('#panel-words').hidden = state.mode !== 'words'; var lp = $('#looks-picker'); if (lp) lp.hidden = state.mode !== 'words'; refreshAction();
    var ss = $('#style-step'); if (ss) ss.hidden = !AI && state.mode === 'photo';
    var sr3 = $('#style-region'); if (sr3) sr3.innerHTML = tplStylePicker(); refreshAction();
    if (getCap().show) { getCap().show = false; save(); var c0 = $('#captoggle-c0'); if (c0) c0.checked = true; var cf0 = $('#cap-create-field'); if (cf0) cf0.hidden = true; }   // new start = no words carried over
    announce(state.mode === 'words' ? 'Describe it selected.' : 'Upload a photo selected.'); return;
  }
  if (t.name === 'captoggle') {
    var on = t.value === 'yes'; getCap().show = on; save();
    var cf = $('#cap-create-field') || $('#cap-fields'); if (cf) cf.hidden = !on;
    if (on) { var ci = $('#cap-create') || $('#cap-text'); if (ci) ci.focus(); }
    if (!on && T.capMod) { T.capMod = null; var cm0 = $('#cap-mod'); if (cm0) cm0.remove(); }
    updateCaption(); announce(on ? 'Add text selected' : 'No text'); return;
  }
  if (t.name === 'style') { state.style = t.value; save(); clearMod(); return; }
  if (t.name === 'aistyle') { state.aiStyle = t.value; save(); var sr2 = $('#style-region'); if (sr2) { sr2.innerHTML = tplStylePicker(); var f2 = $('#aistyle-' + (t.value === 'asis' ? 'asis' : Object.keys(AI_STYLES).indexOf(t.value))); if (f2) f2.focus(); } refreshAction(); announce(t.value === 'asis' ? 'As is: your photo, printed unchanged' : AI_STYLES[t.value].name + ' style'); return; }
  if (t.name === 'pick') {
    T.approved = false;
    var p = t.value.split(':'); state.selected = { setId: +p[0], i: +p[1] }; save();
    var b = $('#use-btn'); b.removeAttribute('aria-disabled'); b.removeAttribute('aria-describedby'); var r = $('#use-reason'); if (r) r.hidden = true;
    announce('Design ' + (+p[1] + 1) + ' of 3 selected'); return;
  }
  if (t.name === 'colour') {
    var s = state.shirt, prev = s.colour; s.colour = t.value; T.sizeNote = null;
    if (s.size && sizeSoldOut(s.colour, s.size)) { T.sizeNote = { size: s.size, colour: s.colour, prev: prev }; s.size = null; }
    save(); updateMockup(); $('#size-region').innerHTML = tplSize(); return;
  }
  if (t.name === 'lookfam') { T.lookFam = t.value; Array.prototype.forEach.call(document.querySelectorAll('.look-grid li'), function (li) { li.hidden = t.value !== 'all' && li.dataset.fam !== t.value; }); announce('Showing ' + (t.value === 'all' ? 'all looks' : t.value + ' looks')); return; }
  if (t.name === 'capfont' || t.name === 'cappos') { getCap()[t.name === 'capfont' ? 'font' : 'pos'] = t.value; save(); updateCaption(); announce(t.name === 'capfont' ? CONFIG.capFonts[t.value].name + ' lettering' : (t.value === 'above' ? 'Words above the design' : 'Words below the design')); return; }
  if (t.name === 'product') { state.shirt.product = t.value; T.sizeErr = false; save(); refresh('#' + t.id); announce(prodOf(t.value).name + ', £' + money(prodOf(t.value).price)); return; }
  if (t.name === 'placement') { state.shirt.placement = t.value; save(); updateMockup(); return; }
  if (t.name === 'size') {
    state.shirt.size = t.value; T.sizeNote = null; save(); var ar = $('#shirt-art'); if (ar) ar.style.transform = 'scale(' + sizeScale() + ')';
    if (T.sizeErr) { T.sizeErr = false; var er = $('#size-err'); if (er) er.remove(); $('#size-group').removeAttribute('aria-describedby'); }
    return;
  }
  if (t.name === 'recipient') {
    state.checkout.recipient = t.value; save(); var els = t.value === 'else';
    $('#recipient-other').hidden = !els; $('#recipient-me-fields').hidden = els; $(els ? '#rname' : '#name').focus(); return;
  }
  if (t.id === 'addr-list') { state.checkout.line1 = t.value; state.checkout.town = CONFIG.addressTown; save(); var l1 = $('#line1'), tw = $('#town'); if (l1) l1.value = t.value; if (tw) tw.value = CONFIG.addressTown; return; }
  if (t.dataset && t.dataset.co === 'billing') { state.checkout.billing = t.checked; save(); }
  if (t.id === 'approve') { T.approved = t.checked; if (t.checked && T.approveErr) { T.approveErr = false; var ar2 = $('#approve-region'); if (ar2) { ar2.outerHTML = tplApprove(); $('#approve').focus(); } } }
});

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if ($('#overlay').firstChild) { e.preventDefault(); closeOverlay(true); return; }
    if (T.demoOpen) { T.demoOpen = false; renderDemo(); return; }
  }
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.nb) { e.preventDefault(); checkDate(); }
  if (e.key === 'Tab' && $('#overlay').firstChild) {          // keep focus inside the open dialog
    var els = $$('#overlay a[href], #overlay button, #overlay input, #overlay [tabindex="0"]').filter(function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!els.length) return; var first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* Long press on the logo toggles the demo panel (facilitator only) */
(function () {
  var timer, fired = false;
  document.addEventListener('pointerdown', function (e) {
    if (!e.target.closest || !e.target.closest('[data-wordmark]')) return;
    fired = false; timer = setTimeout(function () { fired = true; try { sessionStorage.setItem('mft-demo', '1'); } catch (x) { /* ignore */ } T.demoOpen = true; renderDemo(); }, 900);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function () { clearTimeout(timer); }); });
  document.addEventListener('click', function (e) { if (fired && e.target.closest('[data-wordmark]')) { e.preventDefault(); fired = false; } }, true);
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-wordmark]')) e.preventDefault(); });
})();

/* =====================================================================
   Demo panel (O2): ?demo in the URL, or long-press the logo
   ===================================================================== */
function demoEnabled() { if (LIVE) return false; var on = /[?&]demo\b/.test(location.search); try { on = on || sessionStorage.getItem('mft-demo') === '1'; } catch (e) { /* ignore */ } return on; }
var SAMPLE_WORDS = 'Biscuit the dog, who once ate an entire birthday cake';
var DEMO_GROUPS = [
  ['Session', [['reset', 'Reset session']]],
  ['Landing', [['cutoff', 'Cut-off passed (toggle)']]],
  ['Create: photo upload', [['up-progress', 'Upload: in progress'], ['up-slow', 'Upload: slow'], ['up-ready', 'Upload: photo ready'], ['up-type', 'Upload: wrong file type'], ['up-large', 'Upload: too large'], ['up-small', 'Upload: too small'], ['up-blurry', 'Upload: blurry (warning)'], ['up-network', 'Upload: network failed']]],
  ['Create: moderation', [['mod-logo', 'Moderation: logo'], ['mod-person', 'Moderation: public figure'], ['mod-character', 'Moderation: character'], ['mod-nsfw', 'Moderation: NSFW (photo)']]],
  ['Tries and generation', [['no-tries', 'Out of tries (Create)'], ['last-try', 'Last free try used'], ['sheet', 'Open "Get more tries"'], ['limit', 'Limit reached after email'], ['gen-error', 'Generation: AI/network error'], ['gen-slow', 'Generation: slow']]],
  ['Your T-shirt', [['stock', 'Sold out: Natural + Navy XXL (toggle)'], ['cleared', 'Size cleared after colour change'], ['lineart', 'Line art design'], ['late', 'Need-by: too soon'], ['fine', 'Need-by: fine'], ['badate', 'Need-by: not a real date']]],
  ['Bag and checkout', [['basket-add', 'Bag: add sample item'], ['basket-empty', 'Bag: empty'], ['fill', 'Checkout: fill valid details'], ['declined', 'Checkout: card declined'], ['pay-network', 'Checkout: network error']]]
];
function renderDemo() {
  var root = $('#demo-root'); if (!demoEnabled()) { root.innerHTML = ''; return; }
  var body = '';
  if (T.demoOpen) {
    body = '<aside class="demo-panel" aria-label="Facilitator demo panel"><div class="demo-panel__head"><h2>Facilitator demo panel</h2><button class="btn btn--secondary" type="button" data-action="demo-toggle" >Close</button></div><p class="demo-panel__note">Not part of the test. Not shown to participants.</p>' +
      DEMO_GROUPS.map(function (g) { return '<h3>' + g[0] + '</h3><div class="demo-grid">' + g[1].map(function (b) { var on = (b[0] === 'stock' && state.demo.stock) || (b[0] === 'cutoff' && state.demo.cutoffPassed); return '<button class="btn btn--secondary" type="button" data-action="demo-' + b[0] + '"' + (on ? ' aria-pressed="true"' : '') + '>' + b[1] + (on ? ' (on)' : '') + '</button>'; }).join('') + '</div>'; }).join('') +
      '<p class="demo-panel__note">Tries left: ' + state.tries.left + (state.tries.unlocked ? ' (email unlocked)' : '') + '. Fake postcode: ' + CONFIG.fakePostcode + '. Email already used: ' + CONFIG.usedEmail + '.</p></aside>';
  }
  root.innerHTML = '<button class="demo-toggle" type="button" data-action="demo-toggle" aria-expanded="' + T.demoOpen + '">Demo</button>' + body;
  if (T.demoOpen) { var h = $('.demo-panel h2', root); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); } }
}
function ensureSet(style) {
  if (!state.sets.length || (style && state.sets[0].input.style !== style)) {
    state.sets.unshift(makeSet({ source: 'words', text: SAMPLE_WORDS, style: style || state.style, subject: 'dog', thumb: null }));
  }
}
function ensureSelection(style) { ensureSet(style); if (!state.selected || findSet(state.selected.setId) !== state.sets[0] || (style && state.sets[0].input.style !== style)) state.selected = { setId: state.sets[0].id, i: 1 }; }
function ensureBasket() { if (!state.basket.length) { ensureSelection(); var s = getSelected(); addItem({ src: s.src, alt: s.alt, colour: 'White', placement: 'front', size: 'M' }); } }
function ensureInput() { if (state.mode === 'photo' && !state.photo) state.photo = { name: 'sample.jpg', thumb: null, status: 'ready' }; else if (state.mode === 'words' && state.idea.trim().length < 3) state.idea = SAMPLE_WORDS; }
function demoAction(k) {
  T.demoOpen = false;
  var d = state.demo;
  var toCreatePhoto = function () { state.mode = 'photo'; T.mod = null; T.upMsg = null; T.upload = null; clearInterval(T.upTimer); };
  switch (k) {
    case 'reset': try { sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ } cancelGen(); state = defaults(); T = { gen: null, upload: null, upMsg: null, mod: null, creating: false, errors: null, payError: null, paying: false, justAdded: false, removed: null, sizeErr: false, sizeNote: null, unlock: null, demoOpen: false, firstLoad: false, lastOk: null }; replaceRoute(''); render({ focus: 'h1' }); toast('Session reset: 3 free tries, empty bag'); return;
    case 'cutoff': d.cutoffPassed = !d.cutoffPassed; save(); nav(''); return;
    case 'up-progress': toCreatePhoto(); T.upload = { pct: 40, thumb: null, slow: false }; save(); nav('create'); return;
    case 'up-slow': toCreatePhoto(); T.upload = { pct: 65, thumb: null, slow: true }; save(); nav('create'); return;
    case 'up-ready': toCreatePhoto(); state.photo = { name: 'sample.jpg', thumb: null, status: 'ready' }; save(); nav('create'); return;
    case 'up-type': case 'up-large': case 'up-small': toCreatePhoto(); T.upMsg = { 'up-type': 'errType', 'up-large': 'errLarge', 'up-small': 'errSmall' }[k]; save(); nav('create'); return;
    case 'up-blurry': toCreatePhoto(); state.photo = { name: 'blurry-sample.jpg', thumb: null, status: 'warn' }; save(); nav('create'); return;
    case 'up-network': toCreatePhoto(); state.photo = { name: 'sample.jpg', thumb: null, status: 'failed' }; save(); nav('create'); return;
    case 'mod-logo': state.mode = 'words'; state.idea = 'The whole group in matching Nike tracksuits at the airport'; T.mod = { cat: 'logo' }; break;
    case 'mod-person': state.mode = 'words'; state.idea = 'Us at the Taylor Swift gig, front row'; T.mod = { cat: 'person' }; break;
    case 'mod-character': state.mode = 'words'; state.idea = 'Pikachu at Tom\'s stag do'; T.mod = { cat: 'character' }; break;
    case 'mod-nsfw': state.mode = 'photo'; state.photo = { name: 'nsfw-sample.jpg', thumb: null, status: 'ready' }; T.mod = { cat: 'nsfw' }; break;
    case 'no-tries': state.tries = { left: 0, unlocked: false }; save(); nav('create'); return;
    case 'last-try': ensureSet(); state.tries = { left: 0, unlocked: false }; save(); nav('designs'); return;
    case 'limit': ensureSet(); state.tries = { left: 0, unlocked: true }; save(); nav('designs'); return;
    case 'sheet': ensureSet(); state.tries = { left: 0, unlocked: false }; save(); nav('designs'); setTimeout(function () { openUnlock('designs', $('[data-action="open-unlock"]')); }, 50); return;
    case 'gen-error': case 'gen-slow': ensureInput(); if (state.tries.left < 1) state.tries.left = 1; d.nextGen = k === 'gen-error' ? 'error' : 'slow'; T.mod = null; save(); startGen(currentInput()); nav('designs'); return;
    case 'stock': d.stock = !d.stock; if (d.stock) { ensureSelection('watercolour'); state.shirt.colour = 'Navy'; } save(); nav('shirt'); return;
    case 'cleared': d.stock = true; ensureSelection('watercolour'); state.shirt.colour = 'White'; state.shirt.size = 'XXL'; T.sizeNote = null; save(); nav('shirt'); toast('XXL is picked in White. Now choose Navy.'); return;
    case 'lineart': ensureSelection('lineart'); delete state.shirt.lineChecked; state.shirt.colour = 'White'; save(); nav('shirt'); return;
    case 'late': case 'fine': case 'badate':
      ensureSelection(); state.shirt.needBy = { open: true, d: k === 'badate' ? '31' : (k === 'late' ? '22' : '7'), m: k === 'badate' ? '2' : (k === 'late' ? '2' : '3'), y: '2027', result: null }; save();
      nav('shirt'); setTimeout(function () { checkDate(); }, 30); return;
    case 'basket-add': ensureBasket(); T.justAdded = true; save(); nav('basket'); return;
    case 'basket-empty': state.basket = []; state.justOrdered = false; save(); nav('basket'); return;
    case 'fill': case 'declined': case 'pay-network':
      ensureBasket(); Object.assign(state.checkout, { email: 'jo.parker@example.com', recipient: 'me', name: 'Jo Parker', postcode: 'BS1 4DJ', line1: '12 Harbour View', town: 'Bristol', manual: true, card: '4242 4242 4242 4242', expiry: '12/29', cvc: '123' });
      if (k === 'declined') d.nextPay = 'declined'; if (k === 'pay-network') d.nextPay = 'network'; T.errors = null; T.payError = null; save(); nav('checkout'); setTimeout(syncSummary, 0);
      toast(k === 'fill' ? 'Valid details filled in.' : 'Details filled in. Tap Pay to see the error.'); return;
  }
  save();
  if (k.indexOf('mod-') === 0) { nav('create'); setTimeout(function () { refreshMod(true); }, 30); }
}
$('#demo-root').addEventListener('click', function (e) {
  var b = e.target.closest('[data-action="demo-toggle"]'); if (!b) return;
  e.stopPropagation(); T.demoOpen = !T.demoOpen; renderDemo();
  if (!T.demoOpen) { var tg = $('.demo-toggle'); if (tg) tg.focus(); }
}, true);

/* =====================================================================
   Boot
   ===================================================================== */
window.addEventListener('resize', syncSummary);
if (T.firstLoad) { /* first render does not steal focus so the skip link stays first */ }
render({ focus: null });
syncSummary();
})();
