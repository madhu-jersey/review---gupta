# AI Google Review Assistant

A review helper for local businesses. A customer scans the QR code or taps the NFC tag on a table stand, rates the visit, and picks what they bought. AI drafts a review from those choices. The customer edits it, the review is copied, and they're sent to Google's review box to paste and post.

There is no database, no login and no dashboard. Every client is one entry in a config file.

First client: **Gupta Jewellers, Bhimavaram** at `/r/gupta-jewellers-bhimavaram`. The site root redirects to the first active client's review page.

```
src/
  config/businesses.ts   ← all clients live here
  app/
    r/[slug]/            public review page (static HTML + one small client component)
    api/generate         AI drafts (zod-validated, rate-limited 30/IP/hour)
    api/count            scan / redirect counters (Upstash Redis)
    print/[slug]/        A6 stand + 85×55 counter card, needs ?key=PRINT_KEY
    stats/[slug]/        this + last month counts, needs ?key=PRINT_KEY
  components/print/      stand card layouts
  lib/                   ai/ (Gemini | Claude), redis, ratelimit, i18n, qr
```

## How it works

| Step | What happens |
|---|---|
| 1. Stars | The customer taps 1–5 stars. The whole page is in English (no language buttons), and so are the reviews. They can confirm they spoke with Gupta; drafts mention him only when confirmed. |
| 2. Suggestions | **Generated automatically right after the stars, with no button.** Suggestions are **always in English** and mention **no product or service**. They cover only the general experience (staff behaviour, explanation, trust, shop atmosphere), in a tone that matches the rating. One draft names Gupta Jewellers in Bhimavaram. The 3 are shown one at a time, with ‹ › arrows, swipe and dots. |
| 3. One tap | **Tapping a suggestion copies it** and opens a "Review copied ✓" panel with the paste steps and a **Copy again** button. Google opens after 4 s, or straight away on **Open Google**; touching the panel stops the countdown. The customer pastes and posts on Google (Google never allows a site to fill its box). |

AI calls per visit: the first suggestions, plus star changes, plus **New suggestions**, capped at 8 successful generations in the browser. Failed generations can be retried. The server allows 30 requests per IP per hour to account for shared mobile-carrier IPs.
If the AI is down, the customer sees a short message and an **Open Google** button, so they can still review the shop.

**Google policy:** every rating from 1 to 5 gets the same Google button. There is no review gating, and nothing offers discounts or gifts. The AI prompt forbids inventing staff names, prices, purity or hallmark claims, or weights.

## Add a new client

**Add one entry to `src/config/businesses.ts` and redeploy.**

```ts
{
  slug: "sri-sai-clinic-tanuku",          // URL: /r/sri-sai-clinic-tanuku (don't change it after printing)
  name: "Sri Sai Clinic",
  logo: "/logos/sri-sai.png",             // file in public/logos/, square, ≥ 600 px (or null)
  city: "Tanuku",
  category: "Clinic",
  placeId: "ChIJ...",                     // see "Find a Google Place ID"
  brandColor: "#0F766E",
  accentColor: "#14B8A6",
  defaultLang: "te",                      // printed stand only: adds a Telugu ("te") or Hindi ("hi") line; "en" = none
  isActive: true,                         // false → page shows only a "Review us on Google" button
  services: [
    { id: "consult", en: "Doctor consultation", te: "డాక్టర్ సంప్రదింపు", hi: "डॉक्टर परामर्श" },
    { id: "lab",     en: "Lab tests",           te: "ల్యాబ్ పరీక్షలు",     hi: "लैब टेस्ट" },
  ],
},
```

Then:
1. `git push` (Vercel redeploys automatically).
2. Open `https://<domain>/r/<slug>` on your phone and run through the flow once.
3. Open `https://<domain>/print/<slug>?key=<PRINT_KEY>`, print the stand, download the QR, and copy the NFC URL.
4. Bookmark `https://<domain>/stats/<slug>?key=<PRINT_KEY>` to check monthly numbers.

Theme ideas: jeweller `#7A1F2B` / `#C9A227`, clinic `#0F766E` / `#14B8A6`, salon `#6B2A5E` / `#E8A0BF`, restaurant `#B4431F` / `#F2A541`.

To pause a client (for example, unpaid), set `isActive: false` and redeploy. The page then shows only a plain Google review button, so printed stands keep working.

## Local setup

```powershell
npm install
copy .env.example .env.local    # then fill in GEMINI_API_KEY and PRINT_KEY
npm run dev
```

Open http://localhost:3000/r/gupta-jewellers-bhimavaram.
Phones need HTTPS for the clipboard, so test real phones on the Vercel preview URL.

## Deploy to Vercel

1. Push to GitHub, then **Import** the repo in Vercel.
2. In **Settings → Environment Variables**, add the variables from `.env.example`.
3. Set `NEXT_PUBLIC_SITE_URL` to your final domain *before* printing any QR codes. The QR encodes `https://<domain>/r/<slug>`.
4. Add Upstash Redis from the Vercel Marketplace (the free tier is enough). It fills in `UPSTASH_REDIS_REST_URL/TOKEN` and powers both the shared 30/hour rate limit and the scan counters. Without it, nothing is counted and the limit is per server instance.
5. Add your custom domain in **Settings → Domains**.

### Counting scans (Upstash Redis)

With Upstash configured, the page increments plain Redis counters through `/api/count`:

| Key | When |
|---|---|
| `scans:<slug>:<YYYY-MM>` | page opened, once per visit (reloads don't count) |
| `redirects:<slug>:<YYYY-MM>:<rating>` | customer tapped **Copy & open Google** after giving `<rating>` stars |

- Months are in India time.
- Counters expire after about 13 months.
- Each IP can add at most 30 counts per hour, so one phone can't inflate the numbers.
- Without Upstash, nothing is counted.

View them at **`/stats/<slug>?key=<PRINT_KEY>`**. It shows this month and last month: scans, sent to Google, conversion %, and redirects for each star rating (5★ … 1★).
"Sent to Google" counts taps on the button. Google decides whether the review is actually posted, so real reviews may be fewer.

## Print tools

`/print/<slug>?key=<PRINT_KEY>` (returns 404 if the key is wrong or `PRINT_KEY` isn't set):
- **A6 stand (105 × 148 mm):** Google-colour strip, G logo, English + Telugu (or Hindi) line, gold stars, 56 mm QR with a multicolour border, SCAN/TAP icons, name and logo, "Powered by".
- **Counter card (85 × 55 mm):** the same content in a horizontal layout.
- **3 mm bleed + crop marks:** toggle this on for print shops.
- **Print / Save as PDF:** the output is vector (text, QR and shapes), so it's sharp at any DPI. Choose Scale 100 % with margins off.
- **QR (SVG):** downloads the QR code (error correction H, logo in the centre).

The toolbar doesn't print and links to Stats. Keep the key private: it opens `/print` and `/stats` for every client, so don't share these links with clients.

## Find a Google Place ID

1. Open https://developers.google.com/maps/documentation/places/web-service/place-id and type the business name into the map's search box.
2. Copy the `ChIJ…` ID.
3. Check it: open `https://search.google.com/local/writereview?placeid=<ID>`. The review box should show the right business.

Gupta Jewellers: `ChIJxTHqXLzTNzoRw1Y1DhVuzNQ`.

## Write NFC tags

1. Use **NTAG213** stickers, 25–30 mm. Use an on-metal type if the stand is metal.
2. In the **NFC Tools** app: **Write → Add a record → URL/URI**, paste `https://<domain>/r/<slug>`, tap **Write**, and hold the sticker to the phone.
3. Test it with an Android phone and an iPhone.
4. Optional: **Other → Lock tag**. ⚠️ This is permanent.

## AI provider

**Groq is the default** (`AI_PROVIDER=groq`) because it's fast.

To get a key:
1. Go to https://console.groq.com/keys and sign in.
2. Click **Create API Key** and copy it.
3. Add it to Vercel as `GROQ_API_KEY`, then redeploy.

| Provider | Key | Models (comma-separated = tried in order) |
|---|---|---|
| Groq | `GROQ_API_KEY` | `GROQ_MODEL`, default `openai/gpt-oss-120b,llama-3.3-70b-versatile` |
| Gemini | `GEMINI_API_KEY` | `GEMINI_MODEL`, default `gemini-3.8-flash` |
| Claude | `ANTHROPIC_API_KEY` | `ANTHROPIC_MODEL`, default `claude-haiku-5-5` |

**Fallback:**
- The provider named in `AI_PROVIDER` goes first.
- Every other provider that has a key set is an automatic backup.
- A busy provider (429/5xx) gets one quick retry, then the next one is tried. A bad key or unknown model skips straight to the next one.
- The whole attempt is capped at about 20 s. If everything fails, the customer gets a plain **Open Google** button and writes the review there.

**Output:** every provider returns JSON, which is validated with zod. Nothing the customer types is stored.

**If a provider retires a model,** change the `*_MODEL` variable on Vercel and redeploy. No code change is needed.

## Before handing over a stand

- [ ] Android Chrome: scan → tap 5★ → English suggestions appear (no products mentioned) → tap one → "Review copied" panel → Google opens → tap the box → paste → Post.
- [ ] iOS Safari: same flow (clipboard and redirect).
- [ ] Tap the NFC tag with both phones.
- [ ] Lighthouse mobile on `/r/<slug>` ≥ 90 (check on the production URL).

# review---gupta
