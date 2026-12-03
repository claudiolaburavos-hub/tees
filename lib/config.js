/* Shop settings the server trusts. Prices here win over anything the browser sends. */
const env = (k, d) => (process.env[k] === undefined || process.env[k] === '' ? d : process.env[k]);
const num = (k, d) => { const v = Number(env(k, d)); return Number.isFinite(v) ? v : d; };

/* Teemill blanks. `gfn` is the Teemill catalogue reference for the blank product (run `npm run teemill:catalog` to list them),
   `colours` maps our colour names to Teemill's exact colour names (the values here are a best guess: check them), `print` is the print file size in pixels (300 dpi). */
const PRODUCTS = {
  tee: {
    name: 'Tee', price: 2199, sizes: ['S', 'M', 'L', 'XL', 'XXL'], chest: true,
    colours: { White: 'White', Natural: 'Natural', 'Heather grey': 'Heather Grey', Navy: 'Navy Blue', Black: 'Black' },
    gfn: env('TEEMILL_GFN_TEE', ''), technology: 'dtg',
    print: { front: { w: 3000, h: 3600 }, chest: { w: 1050, h: 1050 } }
  },
  hoodie: {
    name: 'Hoodie', price: 3699, sizes: ['S', 'M', 'L', 'XL', 'XXL'], chest: true,
    colours: { 'Heather grey': 'Heather Grey', Navy: 'Navy Blue', Black: 'Black', White: 'White' },
    gfn: env('TEEMILL_GFN_HOODIE', ''), technology: 'dtg',
    print: { front: { w: 3000, h: 2700 }, chest: { w: 1050, h: 1050 } }
  },
  tote: {
    name: 'Tote bag', price: 1899, sizes: null, chest: false,
    colours: { Natural: 'Natural', Black: 'Black' },
    gfn: env('TEEMILL_GFN_TOTE', ''), technology: 'dtg',
    print: { front: { w: 3000, h: 3300 } }
  },
  mug: {
    name: 'Mug', price: 1699, sizes: null, chest: false,
    colours: { White: 'White' },
    gfn: env('TEEMILL_GFN_MUG', ''), technology: 'mug_sublimation',
    print: { front: { w: 1500, h: 1050 } }
  }
};

/* Our size names -> Teemill's, if they differ (check with npm run teemill:catalog) */
const TEEMILL_SIZES = { S: 'S', M: 'M', L: 'L', XL: 'XL', XXL: 'XXL' };

module.exports = {
  PRODUCTS, TEEMILL_SIZES,
  DARK: ['Black', 'Navy'],
  MAX_QTY: 10,
  CAP_MAX: 30,
  baseUrl: () => env('PUBLIC_BASE_URL', 'http://localhost:3000').replace(/\/$/, ''),
  secret: () => {
    const s = env('SESSION_SECRET', '');
    if (!s && process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is not set');
    return s || 'dev-only-secret';
  },
  models: { draw: env('DRAW_MODEL', 'claude-opus-5-5'), check: env('CHECK_MODEL', 'claude-haiku-5-5') },
  limits: {
    freeTries: num('FREE_TRIES', 3), extraTries: num('EXTRA_TRIES', 5),
    ipTriesPerDay: num('IP_TRIES_PER_DAY', 12), dailyTryCap: num('DAILY_TRY_CAP', 400),
    drawsPerTry: 6   // 3 drawings plus up to 3 automatic retries
  },
  mock: { ai: env('MOCK_AI', '0') === '1', stripe: env('MOCK_STRIPE', '0') === '1', teemill: env('MOCK_TEEMILL', '0') === '1' },
  retention: { unorderedPhotoDays: 7, afterOrderDays: 30 },
  /* Never printed: hate. Matched as whole words in descriptions and captions. Claude double-checks captions too. */
  hateWords: ['nazi', 'nazis', 'neo-nazi', 'hitler', 'adolf', 'swastika', 'heil', 'sieg heil', 'third reich', 'kkk', 'ku klux', 'white power', 'white pride',
    'white supremacy', 'master race', '1488', '14 words', 'gas the', 'race war'],
  /* Not blocked: orders that mention these are held for a quick human look before printing (brands, characters, famous people). */
  reviewWords: ['nike', 'adidas', 'disney', 'marvel', 'pixar', 'coca-cola', 'coca cola', 'gucci', 'starbucks', 'logo', 'pokemon', 'pikachu', 'mickey',
    'spiderman', 'spider-man', 'batman', 'superman', 'harry potter', 'peppa pig', 'star wars', 'barbie', 'taylor swift', 'king charles', 'elon musk',
    'donald trump', 'beyonce', 'celebrity', 'famous']
};
