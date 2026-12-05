# Live Queue for Salons

A live queue for salons. Customers scan a QR code (or open a link), enter their name and WhatsApp number and get a token like **A-27**. Their phone then shows a live screen: how many are ahead, the estimated wait and the queue, moving forward without a refresh. When their turn is close they get an alert on screen and on WhatsApp, and they walk straight to the chair.

Staff run everything from one dashboard, and a TV in the salon shows "Now serving".

It's **multi-tenant and white-label**: each salon gets its own link, PIN, chairs, colours and logo from the owner console, with no new deployment.

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
- Supabase: Postgres, Realtime and Storage
- Vercel hosting. The free tiers of Vercel and Supabase are enough for the demo.

## Pages

| Route | Who | What |
| --- | --- | --- |
| `/` | Everyone | Landing page with the pitch, **See live demo** and **Get this for your salon** (WhatsApp) |
| `/demo` | You, pitching | Customer phone + staff dashboard + TV side by side, with **Simulate rush hour**, **Auto-play** and **Reset demo** |
| `/s/<slug>` | Customers | Join page: open/closed, waiting count and wait estimate, name + WhatsApp number |
| `/s/<slug>/t/<ticket>` | Customers | Live ticket: token, ahead of you, estimated wait, live queue, alerts, Leave queue |
| `/s/<slug>/display` | Salon TV | "Now serving" per chair, next 5, waiting count, join QR code |
| `/s/<slug>/poster` | Salon | Printable A4 QR poster (English + Urdu) |
| `/s/<slug>/admin` | Staff (6-digit PIN) | Chairs (Call next / Started / Done / No-show), waiting list, walk-ins, WhatsApp buttons, open/closed, today's stats |
| `/owner` | You (`OWNER_PASSWORD`) | Create and edit salons, chairs, settings, WhatsApp templates, theme and logo |

## Local development

Requirements: Node.js 20+ (developed on 24), npm, and a Supabase project.

```bash
npm install
cp .env.example .env.local   # then fill it in (see below)
npm run dev                  # http://localhost:3000
```

Then set up the database (next section) and open http://localhost:3000/demo.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / server |
| `npm run test` | Unit tests (Vitest): tokens, phone numbers, wait estimates, ahead-of-you, stats, themes |
| `npm run test:e2e` | End-to-end test (Playwright) against local dev. First run `npx playwright install chromium`. It uses the demo salon and clears its tickets for today. |
| `npm run typecheck` | Generate route types and run `tsc` |
| `npm run lint` | ESLint |

### Environment variables

All are listed in `.env.example`. Put them in `.env.local` locally and in Vercel's project settings in production.

| Variable | Where it's used |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable (anon) key. Safe in the browser: RLS only allows reading salons, chairs and tickets |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret (service role) key. **Server only**: every write goes through the server with this key |
| `SESSION_SECRET` | Signs the staff and owner cookies. At least 32 random bytes: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `OWNER_PASSWORD` | Password for `/owner`. Use a long one in production |
| `NEXT_PUBLIC_APP_URL` | Public base URL (no trailing slash), used in QR codes and WhatsApp links |
| `NEXT_PUBLIC_SALES_WHATSAPP` | Your WhatsApp number with country code, digits only (e.g. `923001234567`), for "Get this for your salon" |
| `WHATSAPP_PROVIDER` | `manual` (default) or `meta_cloud_api` (see below) |
| `META_WA_TOKEN`, `META_WA_PHONE_NUMBER_ID` | Only for `meta_cloud_api` |

## Deployment

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com) (free tier is fine). Pick a region close to your customers and Vercel region, e.g. Mumbai (`ap-south-1`) for Pakistan.
2. Run the schema: open **SQL Editor → New query**, paste the whole of `supabase/migrations/20261205000000_init.sql` and click **Run**. (Or with the Supabase CLI: `supabase link` then `supabase db push`.)
3. Run the seed the same way with `supabase/seed.sql`. It creates the **Demo Salon** (slug `demo`, 3 chairs, staff PIN `123456`, Neon Night theme) used by `/demo`.
4. Storage: the migration already creates the public **`logos`** bucket. Check that it's under **Storage**; if not, create a public bucket named `logos`.
5. Copy the keys from **Project Settings → API Keys**: the project URL, the publishable/anon key and the secret/service role key.

The migration enables RLS on every table. The anonymous role can only `SELECT` from `salons`, `chairs` and `tickets` (which hold no customer names or phones). Names and phones live in `ticket_contacts`, which only the server can read. `tickets`, `chairs` and `salons` are added to the `supabase_realtime` publication.

### 2. Vercel

1. Push the repo to GitHub.
2. In Vercel: **Add New → Project**, import the repo. The framework is detected as Next.js; keep the default build settings.
3. Under **Environment Variables**, add every variable from the table above. For `NEXT_PUBLIC_APP_URL` use the URL Vercel will give you (e.g. `https://your-project.vercel.app`). If you don't know it yet, deploy once, copy the URL, set the variable and **redeploy** (`NEXT_PUBLIC_*` values are baked in at build time).
4. Deploy. Open `/demo` to check everything is connected.
5. Optional: add your own domain in Vercel, then update `NEXT_PUBLIC_APP_URL` and redeploy. Reprint any posters, since QR codes contain this URL.

## Onboard a new salon in 5 minutes

1. **Create the salon** at `/owner` → **+ New salon**: name, slug (it becomes `/s/<slug>`), a 6-digit staff PIN and the number of chairs.
2. **Set its colours and logo** on the salon's edit page: pick Neon Night or Clean Light, choose the brand colour (the preview updates live), click **Save theme** and upload a square logo (PNG/JPG/WebP, up to 1 MB). Set the average service time, "alert when N ahead" and the WhatsApp messages while you're there.
3. **Print the poster**: open the salon's **Poster** link, click **Print poster**, choose A4 and turn on "Background graphics".
4. **Give the staff the admin link and PIN**: the **Admin** link (copy button on `/owner`) and the PIN you set. They can use any phone, tablet or laptop.
5. **Put the display on the salon's TV**: open the **Display** link in the TV's browser (or a stick PC / Chromecast tab) and press **Fullscreen**.

## WhatsApp alerts

**v1, manual (default):** In the staff dashboard, every waiting customer and every called customer has a **WhatsApp** button. It opens `https://wa.me/<number>?text=<message>` with the salon's template filled in (`{name}`, `{token}`, `{salon}`, `{chair}`, `{link}`), so staff send it with one tap from their own WhatsApp. The button is highlighted when a customer is within "alert when N ahead" or has been called, and shows "✓ Sent hh:mm" once tapped.

**v2, automatic (code ready, off by default):** Set `WHATSAPP_PROVIDER=meta_cloud_api`, `META_WA_TOKEN` and `META_WA_PHONE_NUMBER_ID`, and messages are sent automatically once per customer when they get close ("soon") and when they're called ("turn"). This needs a **WhatsApp Business account on the Meta Cloud API with approved message templates**:

| Template name | Body parameters |
| --- | --- |
| `queue_soon` | `{{1}}` name, `{{2}}` token, `{{3}}` salon, `{{4}}` live link |
| `queue_turn` | `{{1}}` token, `{{2}}` chair |

Create them in English (`en`) and/or Urdu (`ur`) to match each salon's default language. The code is in `lib/notify/`.

## Customising per salon

- **Theme:** everything visual comes from CSS variables generated from `salons.theme` (`lib/theme/`). The two presets are **Neon Night** and **Clean Light**; the owner console sets a preset, a brand colour, individual colours, corner radius and glow.
- **Fully custom design:** create `themes/<slug>.ts` exporting a `ThemeOverride` and register it in `themes/index.ts`.
- **Language:** English or Urdu per salon (owner console), and customers can switch with the **اردو / English** toggle. Strings live in `messages/en.ts` and `messages/ur.ts`.

## Project layout

```
app/                 routes (see the table above); server actions live next to their pages
components/          UI: customer/, admin/, display/, owner/, demo/, ui.tsx (themed primitives)
lib/queue/           pure queue logic: tokens, phone numbers, ahead-of-you, wait estimates, stats
lib/live/            snapshot fetching + realtime hook with polling fallback
lib/notify/          WhatsApp templates, wa.me links, manual / Meta Cloud API providers
lib/server/          server-only: sessions, rate limits, access keys, staff data, QR codes
lib/theme/           presets and theme → CSS variables
messages/            en.ts, ur.ts
supabase/            migrations/ and seed.sql
tests/unit, tests/e2e
DECISIONS.md         choices made where the spec left room
```

## Not in v1

Appointments and booking, choosing a stylist, services with different durations, payments, SMS, customer accounts, multi-branch chains, reports beyond today's stats, native apps.
