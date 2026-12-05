# Build a Live Queue System for Salons (pitch demo → white-label product)

You are building a lean but production-quality web app. Read this whole file before writing any code. Then reply with a short plan (folder structure, milestones, anything you need from me) and wait for my OK before starting Milestone 1.

## How to work

- Build in the milestones listed in section 15. After each one: run it locally, run the tests, commit to git with a clear message, and tell me exactly what to check in the browser.
- When you need credentials (Supabase URL/keys, secrets), stop and ask me. Never invent or hard-code them. Put them in `.env.local` and document every variable in `.env.example`.
- Keep it simple. Don't add features that aren't in this file. If something is ambiguous, pick the simplest option and note it in `DECISIONS.md`.
- Everything visual must come from theme tokens (CSS variables). No hard-coded colors inside components, because I will re-skin this for each salon client.

## 1. The product

**Problem (from my promo video):** at rush hour every chair is full, 7 people are waiting, the wait climbs past 2 hours, and customers give up and walk out. Paper tokens don't help, because nobody knows which number is being served.

**Solution: a live queue.**

1. The customer scans a QR code in the salon, or opens a link from home. They enter their name and WhatsApp number, tap **Join queue**, and get a token like **A-27**.
2. Their phone shows a live screen with their number, **Ahead of you: 3**, an estimated wait, and the queue list (A-24 In chair, A-25 Waiting … A-27 YOU). It moves forward in real time without a refresh.
3. When their turn is close, they get an alert on WhatsApp and on screen: "A-27 — your turn is next. Please come to the salon."
4. They walk in and go straight to the chair.

Staff run everything from one dashboard, and a TV in the salon shows "Now serving".

This first version is a **demo for pitching** to salon owners, but it must be **multi-tenant from day one**. When a salon signs up, I add it from an owner console and give it its own branding, with no new deployment.

## 2. Stack

- Next.js (latest stable, App Router) + TypeScript + Tailwind CSS
- Supabase: Postgres + Realtime + Storage (for logos)
- Deployed on Vercel. The free tiers of Vercel and Supabase must be enough for the demo.
- `qrcode` (or similar) for QR codes, `jose` for signed session cookies, `bcryptjs` for PIN hashes, `zod` for input validation
- Vitest for unit tests, Playwright for one end-to-end test
- Use pnpm or npm (your choice, but be consistent)

## 3. Routes

### Public

- `/`: landing page that pitches the product. Follow the story in section 1: the rush-hour problem, then the paper-token problem, then the live queue, the WhatsApp alert and going straight to the chair. CTAs: "See live demo" → `/demo`, and "Get this for your salon" → WhatsApp link built from `NEXT_PUBLIC_SALES_WHATSAPP`.
- `/demo`: my pitch screen for a laptop. Three panels side by side:
  - the customer's phone (iframe inside a phone frame)
  - the staff dashboard
  - the TV display

  Buttons: **Simulate rush hour**, **Auto-play**, **Reset demo** (see section 8).
- `/s/[slug]`: customer join page, mobile-first. Shows the salon logo/name, whether the queue is open or closed, and the current waiting count and estimated wait *before* joining. Form fields:
  - name (required)
  - WhatsApp number (required). Accept Pakistani formats (`03xx…`, `+92…`, `92…`) and normalize to E.164.

  Joining redirects to the ticket page.
- `/s/[slug]/t/[ticketId]?k=[accessKey]`: the customer's live ticket page. Shows:
  - a big token (A-27) and its status
  - ahead of you, and estimated time
  - the live queue list. Show only tokens and statuses here, never other customers' names or phones.
  - a "Leave queue" button

  Save the ticket id and access key in localStorage. If the customer reopens `/s/[slug]` on the same phone, take them back to their ticket.
- `/s/[slug]/display`: TV screen (landscape, fullscreen-friendly). Shows each chair with its "Now serving" token, the next 5 waiting, the waiting count, the estimated wait, and a large QR code to join. Updates live.
- `/s/[slug]/poster`: printable A4 poster with the salon logo, "Skip the wait — scan to join the queue" (English + Urdu) and a big QR code. Use print CSS.

### Staff

- `/s/[slug]/admin`, protected by a per-salon 6-digit staff PIN (section 9). It shows:
  - **Chair cards** with the chair label, the current ticket and its status (Called / In chair with a running timer), and the buttons **Started** (customer sat down), **Done** (auto-advance, section 5) and **No-show**. An empty chair shows **Call next**.
  - **Waiting list** in order: token, name, phone, joined time, wait so far, and source (online or walk-in). Each row has a WhatsApp button (section 6) and Remove.
  - **Add walk-in**: name only (phone optional). It gets the next token.
  - A **Queue open/closed** toggle.
  - **Today's stats**: number served, average wait, average service time, and no-shows/cancelled.
- `/owner`: my console, protected by `OWNER_PASSWORD`.
  - It lists all salons. For each one I can set or change:
    - name and slug, and reset the staff PIN
    - chairs (add, rename, disable)
    - token prefix and average service minutes
    - "alert when N ahead" and no-show grace minutes
    - default language and WhatsApp message templates
    - theme (preset + color pickers + logo upload)
  - It shows each salon's join, admin, display and poster links with copy buttons.

## 4. Data model (Supabase migration in `supabase/migrations/`)

Keep customer personal data out of every table the browser can read.

- `salons` (public-readable):
  - id, slug (unique), name, address, timezone (default `Asia/Karachi`)
  - token_prefix (default `A`), avg_service_minutes (default 30)
  - notify_when_ahead (default 2), no_show_grace_minutes (default 10)
  - is_queue_open, max_queue (nullable)
  - default_language (`en` or `ur`), theme (jsonb), logo_url
  - wa_template_soon, wa_template_turn, is_demo, created_at
- `salon_secrets` (server only): salon_id, staff_pin_hash.
- `chairs` (public-readable): id, salon_id, label, sort_order, is_active.
- `tickets` (public-readable, **no personal data**):
  - id, salon_id, service_date (the date in the salon's timezone)
  - token_number, token_label (`A-27`)
  - status: `waiting` | `called` | `in_service` | `done` | `no_show` | `cancelled`
  - chair_id, source (`online` | `walk_in`)
  - joined_at, called_at, started_at, finished_at, soon_alert_at, turn_alert_at
  - unique on (salon_id, service_date, token_number)
- `ticket_contacts` (server only): ticket_id, customer_name, phone_e164, access_key_hash.
- `daily_counters` (server only): salon_id, service_date, last_number.
- `rate_limits` (server only): a small table for counting join and PIN attempts, so no extra service is needed.

**RLS:** enable it on every table. The anonymous role may only SELECT from `salons`, `chairs` and `tickets`. It has no other access and can write nowhere. All writes go through Next.js server actions or route handlers that use the service-role key. Add `tickets` and `chairs` to the `supabase_realtime` publication.

**Seed** (`supabase/seed.sql` or a script): a demo salon with slug `demo`, name "Demo Salon", 3 chairs, `is_demo = true`, staff PIN `123456` and the Neon Night theme.

## 5. Queue rules

Put this logic in `lib/queue/` as pure functions, plus Postgres functions where it must be atomic. Unit-test it.

- **Tokens:** use a daily counter per salon that resets at midnight in the salon's timezone. Generate the number atomically in a Postgres function (`insert … on conflict … do update … returning`), so two people joining in the same second never get the same token. The label is the prefix + "-" + the number.
- **One active ticket per phone, per salon, per day.** If the number already has a waiting or called ticket, return that ticket instead of creating a new one.
- **Refusing joins:** refuse with a friendly message when the queue is closed or max_queue has been reached.
- **Auto-advance:** a Postgres function `advance_chair(chair_id)` does the following in one transaction:
  1. Mark the chair's current ticket `done` and set finished_at.
  2. Take today's `waiting` ticket with the lowest token number (`for update skip locked`).
  3. Set that ticket to `called`, with this chair and called_at.

  If nobody is waiting, the chair becomes free. **Call next** on an empty chair uses the same function.
- **Started:** `called` → `in_service`, and set started_at.
- **No-show:** `called` → `no_show`, then auto-advance that chair. Once the grace minutes have passed, the chair card shows a "Grace over" badge. No cron job is needed for this.
- **Leave queue:** with a valid access key, the customer can cancel a ticket that is still waiting.
- **Ahead of you** = the number of today's `waiting` tickets with a lower token number.
- **Estimated wait:** `estimateWaits(chairs, tickets, avgServiceMinutes, now)` simulates the chairs.
  1. Work out when each active chair is free: (started_at or called_at) + the average minutes, but never earlier than now. An empty chair is free now.
  2. Go through the waiting tickets in order. Give each one the chair that frees up first. That time is the ticket's estimated start.
  3. Once 3 or more services are done today, use today's real average service time. Until then, use the salon setting.

  Display the result as "~25 min" or "~1 h 10 min".
- Only today's tickets are ever shown. Open tickets from earlier days are simply ignored.

## 6. Alerts

### On the customer's screen (while the page is open)

- When ahead ≤ `notify_when_ahead`, show a "Get ready" banner.
- When the status becomes `called`, show a full-screen "Your turn — please come in. Chair 2".
- With both alerts: play a short chime (Web Audio), vibrate (`navigator.vibrate`) and flash the tab title. Use the Notification API if the customer allowed it; ask once, right after they join.
- Re-sync on `visibilitychange`, because phones put background tabs to sleep.

### WhatsApp, v1: one-tap manual

- In the admin waiting list and on the chair cards, a WhatsApp button opens `https://wa.me/<number>?text=<message>` with the salon's template filled in. Placeholders: `{name}`, `{token}`, `{salon}`, `{chair}` and `{link}`, which is the customer's live ticket page.
- Highlight the button when a customer is within `notify_when_ahead` or has been called.
- When it's tapped, record soon_alert_at or turn_alert_at, so staff can see who has already been messaged.

### WhatsApp, v2: automatic (code ready, off by default)

- Add a `lib/notify/` interface with two providers: `manual` (the default) and `meta_cloud_api`.
- When `WHATSAPP_PROVIDER=meta_cloud_api` and its env vars are set, send template messages automatically on "soon" and on "called".
- Note in the README that this needs a WhatsApp Business account with approved message templates.

### Default templates (English + Urdu)

- Soon: "{name}, your token {token} at {salon} is coming up — please start heading over. Live status: {link}"
- Turn: "{token} — it's your turn! Please come to the salon. Chair: {chair}"

## 7. Design: the default "Neon Night" theme (match my video)

- **Background:** very dark navy (#050B1F to #0A1430) with a faint dot grid.
- **Outlines and badges:**
  - Cards: thin glowing cyan/blue outlines (box-shadow glow), corners rounded 16–24px.
  - Pill badges with a small dot, e.g. "● LIVE QUEUE", "● RUSH HOUR".
  - Colors: a green "● LIVE" indicator, amber for waiting and warnings, red/pink for "FULL".
- **Token card:** a solid blue gradient card with very large bold numerals ("A-27").
- **Queue rows:**
  - all rows are dark cards
  - the in-chair row has a green outline and a thin progress bar
  - the customer's own row has a blue outline and a "YOU" pill
- **Stat chips** as in the video: a small uppercase label ("AHEAD OF YOU", "WAIT TIME", "CHAIRS 3/3") above a big number.
- **Fonts** (via `next/font`):
  - headings: a geometric sans such as Poppins or Plus Jakarta Sans
  - body: Inter
  - Urdu: Noto Nastaliq Urdu
- **Motion:** smooth but light. Rows slide up when the queue advances, and "ahead of you" counts down. Respect `prefers-reduced-motion`.
- **Theme system:**
  - Generate CSS variables from `salons.theme` for all colors, the radius, glow strength, fonts and the logo.
  - Ship two presets: **Neon Night** (described above) and **Clean Light** (white, soft shadows, the salon's brand color). In a pitch I can then show a salon "this is how it looks in your colors".
  - For a client who wants a fully custom design, allow an optional override file per salon in `themes/<slug>.ts`.
- **Mobile:** the customer pages are mobile-first. Test them at 360px wide, use large tap targets, and make sure they work on slow 4G.

## 8. Demo mode (only for salons with `is_demo = true`)

- **Simulate rush hour:**
  - fill all chairs
  - add about 7 walk-ins with realistic Pakistani names
  - create one online ticket for the phone panel, about 4th in line
  - open that ticket's page in the `/demo` phone iframe
- **Auto-play:** roughly every 8 seconds, mark a random busy chair Done. Now and then, add a new customer or press "Started" on a called ticket. The phone in `/demo` should visibly count down: Ahead 3 → 2 → 1 → Your turn.
- **Reset demo:** delete today's demo tickets.
- The staff panel inside `/demo` may open the demo salon's admin without the PIN.
- All of this must be refused on non-demo salons, checked on the server.

## 9. Security & privacy

- **Staff sessions:** check the PIN against its bcrypt hash, then set an httpOnly, secure, signed cookie (jose, `SESSION_SECRET`). The cookie is scoped to that salon and expires after 12 hours. Limit PIN attempts, e.g. 5 per 10 minutes per IP and salon.
- **Owner console:** protected by the `OWNER_PASSWORD` env var, using the same cookie approach.
- **Input:** validate every input on the server with zod, and rate-limit joins per IP and salon.
- **Customer data:** never send customers' names or phones to public pages. The ticket access key is random (at least 128 bits), and only its hash is stored.
- **Service-role key:** keep it in server-only files, with a guard such as `import 'server-only'`.

## 10. Language

English by default, with an **اردو** toggle; each salon sets its own default language. Use simple dictionary files (`messages/en.ts`, `messages/ur.ts`) and switch the layout to RTL when Urdu is on. Tokens and numbers stay in Latin digits.

## 11. Realtime

The customer, admin and display pages subscribe to Supabase Realtime (postgres changes) on `tickets` and `chairs`, filtered by salon_id. On any change, re-fetch the derived view; this is simpler than patching state. If the connection drops, fall back to polling every 15 seconds and show a small "reconnecting" indicator.

## 12. Tests

- **Vitest:**
  - token labels and phone normalization
  - `estimateWaits`, with these cases: an empty queue, all chairs busy, more chairs than customers, and the real versus the default average
  - the "ahead of you" count
- **Playwright** (against local dev): a customer joins the demo salon → staff log in with the PIN → staff mark chairs Done until that customer is called → the customer page shows "Your turn" without a reload.
- Add the scripts `npm run test` and `npm run test:e2e`.

## 13. Deployment (write all of this into README.md)

- **Supabase:**
  - Create a project.
  - Run the migrations and the seed, either with the Supabase CLI or by pasting the SQL into the SQL editor.
  - Create a public `logos` storage bucket.
- **Vercel:** push to GitHub, import the repo, set the env vars and deploy. `NEXT_PUBLIC_APP_URL` is used to build QR codes and WhatsApp links.
- **`.env.example`** lists:
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
  - `SESSION_SECRET`, `OWNER_PASSWORD`
  - `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SALES_WHATSAPP`
  - `WHATSAPP_PROVIDER`, `META_WA_TOKEN`, `META_WA_PHONE_NUMBER_ID`
- **"Onboard a new salon in 5 minutes"** section:
  1. Create the salon in `/owner`.
  2. Set its colors and logo.
  3. Print the poster.
  4. Give the staff the admin link and PIN.
  5. Put the display on the salon's TV.

## 14. Not in v1 (don't build these, but keep the code ready for them)

Appointments and booking, choosing a specific stylist, services with different durations, payments, SMS, customer accounts, multi-branch chains, reports beyond today's stats, native apps.

## 15. Milestones

1. Project setup, Supabase schema + RLS + seed, and the theme system with both presets.
2. Customer join page and live ticket page, with realtime and wait estimates.
3. Staff admin: PIN login, chairs, auto-advance, walk-ins, WhatsApp buttons, stats.
4. TV display and printable QR poster.
5. Owner console: create and edit salons, branding, logo upload.
6. Landing page, the `/demo` pitch screen and the simulation.
7. Urdu toggle, tests and README, then deploy to Vercel. At the end, give me the live URLs.

## Done means

- I can open `/demo` on my laptop, press Simulate rush hour and then Auto-play, and watch the customer phone go from "Ahead 3" to "Your turn" by itself.
- I can create a second salon in `/owner` with its own colors and logo, print its poster, scan the QR code with my phone, join, and get called from that salon's admin page.
- Two phones joining at the same moment never get the same token.
- No public page or public network response ever contains another customer's name or phone number.
- `/s/[slug]` scores 90 or higher on mobile Lighthouse for accessibility, and aims for 90 or higher on performance.
