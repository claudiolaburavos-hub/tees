# had to be there.

Describe a picture or upload a photo → Claude draws it in the style you pick (or prints the photo as it is) → add words if you like → printed by Teemill on a tee, hoodie, tote or mug, paid with Stripe.

The shop front is the same page as the prototype (`public/`). In live mode it talks to the server routes in `pages/api/` instead of the artifact viewer.

## What's built

| Part | Where | Notes |
|---|---|---|
| Shop front | `public/index.html`, `public/app.js` | `window.HTBT_LIVE = true` switches on the server calls. Demo panel, fake card form and "this is a test" notes are off in live mode. |
| Drawing | `pages/api/try.js`, `pages/api/draw.js`, `lib/prompts.js` | Prompts live on the server, so the API can only draw shop designs. 3 drawings per try, one automatic retry each. |
| Tries and spend limits | `lib/tries.js` | 3 free tries per visitor, 5 more with an email. Per-IP daily limit and a shop-wide daily cap (your spending ceiling). A try is only charged if a drawing succeeds. |
| Checks | `lib/moderation.js`, `pages/api/photo.js`, `pages/api/check-caption.js` | Hate is blocked (word list + Claude). Explicit photos blocked. Brands, characters and famous names are not blocked: the order is held for you to look at. Captions are re-checked at checkout. |
| Photos for "As is" | `pages/api/photo.js` | The page uploads a 2800px copy. Deleted after 7 days if not ordered. |
| Checkout | `pages/api/checkout.js` | Prices come from `lib/config.js`, never the browser. Stripe Checkout collects email, phone, UK address and an optional gift note. |
| Payment → print | `pages/api/webhook.js`, `lib/orders.js`, `lib/print.js`, `lib/teemill.js` | Builds a transparent PNG print file (caption turned into outlines), creates a hidden Teemill product per item, places the order and confirms the cheapest shipping. |
| Held orders | `pages/api/admin/approve.js` | You get an email with a link: see the designs, press "Approve and send to print", or refund in Stripe. Same link retries an order that failed to reach Teemill. |
| Clean-up | `pages/api/cron/cleanup.js` | Daily. Unordered photos after 7 days, order files 30 days after sending to print, abandoned checkouts after 7 days. |

## Tested so far, and what isn't

- `npm run build && npm run test:e2e` runs the whole flow with Claude, Stripe and Teemill faked: draw → product page with words → bag → checkout → confirmation → print file (3000 × 3600 px) → order marked sent. It also checks the hate caption block, price/colour tampering, drawing without a try, and requests from other websites. All pass.
- **Not tested against the real services yet.** The Claude, Stripe and Teemill calls follow their published APIs, but nothing has been run with real keys. The Teemill part is the least certain: I wrote it from Teemill's OpenAPI clients, not from a working order. Do one real test order (below) before you tell anyone about the shop.

## Launch steps

### 1. Accounts and keys
1. **Anthropic**: console.anthropic.com → API keys. Add billing and set a monthly spend limit there too.
2. **Stripe**: dashboard.stripe.com. Start in test mode. Turn on Settings → Emails → "Successful payments" so customers get a receipt (the shop doesn't send its own emails).
3. **Teemill**: create a store/project, then Integrations → API for the private key. Note the project name.
4. **Vercel**: import the project (see step 2), then Storage → connect **Blob** and **Upstash Redis** (from the Marketplace). They add their own environment variables.
5. **Resend** (optional): for owner alerts by email. Without it, alerts only go to the Vercel logs.

### 2. Put the code on GitHub and Vercel
1. On github.com create a new **private** repository, then upload the contents of this folder (Add file → Upload files works; leave out `node_modules`).
2. On vercel.com → Add New → Project → pick the repository. Framework: Next.js (detected).
3. Settings → Environment Variables: copy everything from `.env.example` and fill it in. `SESSION_SECRET` and `CRON_SECRET` are any long random strings.

### 3. Match Teemill's catalogue
Run `TEEMILL_API_KEY=… TEEMILL_PROJECT=… npm run teemill:catalog "t-shirt"` (and again for hoodie, tote, mug). For each product:
- put its ref into `TEEMILL_GFN_TEE`, `TEEMILL_GFN_HOODIE`, `TEEMILL_GFN_TOTE`, `TEEMILL_GFN_MUG`;
- check the colour and size names it prints against `lib/config.js` (`colours` and `TEEMILL_SIZES`). They must match exactly. The ones there now are guesses;
- check the print area size Teemill wants for each blank and update `print` in `lib/config.js`.

If the script's endpoint 404s, Teemill may have renamed it: check their developer docs.

### 4. Stripe webhook
Stripe → Developers → Webhooks → Add endpoint: `https://your-domain/api/webhook`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.

### 5. One real test order (in this order)
1. Stripe in **test mode**, Teemill keys live: draw a design, add words, order with card 4242 4242 4242 4242. Check the Vercel logs, the order in Teemill, and the print file it received. Cancel it in Teemill if it went through.
2. Do the same with an "As is" photo on a mug, and with a word from the review list (e.g. "Batman") to see the hold email and approve link.
3. Switch Stripe to live keys and buy one tee yourself. Check it arrives and the print looks right.

### 6. Before you open
- **Prices**: when we checked earlier, Teemill's price for a printed tee was around £15, before Stripe fees and the drawing cost, so at £21.99 the margin is thin. Check Teemill's current prices for all four products and set `price` in `lib/config.js` and `CONFIG.products` in `public/app.js` (they must match).
- **Drawing cost**: each try is 3 drawings with `DRAW_MODEL`. Check the cost of a few real tries in the Anthropic console, then set `DAILY_TRY_CAP` so a bad day can't surprise you. `claude-sonnet-5-5` is cheaper; compare the quality first.
- **Legal pages**: the short terms and privacy text in the shop (`info-sheet` in `public/app.js`) are written to match what the code does, but they're not reviewed. Get the full terms and privacy notice checked, and add your business name and address.
- **Contact address**: `CONFIG.contact` in `public/app.js` is `hello@hadtobethere.co.uk`. Make sure that mailbox exists.
- Bump `?v=` on `app.js` in `public/index.html` whenever you change it, so browsers don't keep the old copy.

## Run it locally
```
npm install
cp .env.example .env.local      # MOCK_AI=1 MOCK_STRIPE=1 MOCK_TEEMILL=1 to fake everything
npm run dev                      # http://localhost:3000
```
Without Upstash and Blob keys it stores everything in `.data/` (fine locally, never on Vercel).

## Known limits
- Drawings use Opus-class Claude by default and take about a minute for 3. `vercel.json` allows the drawing function 120 seconds: check your Vercel plan allows that.
- Photo uploads over about 4 MB after resizing will fail (Vercel's request limit). The page resizes to 2800px JPEG, which is normally 1–3 MB.
- HEIC photos that the browser can't open can't be drawn or printed "As is". Most phones convert to JPEG when uploading through a browser.
- Each order creates hidden products in your Teemill store (tagged `htbt-custom`). That's how Teemill's API takes custom artwork; tidy them up now and then if they get in the way.
- Order emails are Stripe's receipt and Teemill's shipping emails (if your Teemill store sends them). There's no custom order email yet.
