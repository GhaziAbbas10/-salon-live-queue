# Decisions

Simplest-option choices made where the spec left room, with the reason.

## Setup

- **npm** as the package manager (pnpm isn't installed on the dev machine).
- **Next.js 16 with Cache Components off.** New Next 16 apps enable `cacheComponents`; every page here shows live, per-request queue data, so it would only add Suspense/prerender constraints with no benefit.
- **Supabase keys:** the new `sb_publishable_…` / `sb_secret_…` keys work as drop-in replacements for the legacy anon / service_role keys, so the env var names from the spec are kept.
- **Migrations are plain SQL** in `supabase/migrations/`, runnable either with the Supabase CLI or by pasting into the SQL editor. The migration also creates the public `logos` storage bucket.

## Data model

- **`advance_chair(chair_id, expected_ticket_id, outcome)`** takes two extra arguments beyond the spec's `advance_chair(chair_id)`. `expected_ticket_id` is the ticket the staff member saw on the chair, so a double-tapped **Done** can't finish the next customer too. `outcome` (`done` / `no_show`) lets **No-show** reuse the same atomic function.
- **One active ticket per chair per day** is enforced by a partial unique index, as a safety net under `advance_chair`.
- **`tickets_today` view** (security invoker, obeys RLS) returns tickets whose `service_date` is today in the salon's own time zone, so browsers never need to work out "today" themselves.
- **`salons` is also in the realtime publication** (as well as `tickets` and `chairs`), so the queue open/closed toggle and branding changes show up live.
- **Rate limits** use a fixed-window counter in the `rate_limits` table via the `hit_rate_limit()` function; expired rows are cleaned up opportunistically.
- **All database functions** are executable only by `service_role` (revoked from `anon`/`authenticated`), so they can't be called through the public API.

## Themes

- `salons.theme` is `{ preset, brand?, colors?, radius?, glow? }`. `brand` is the one-colour shortcut for Clean Light: it sets primary, accent and the token card gradient.
- Colour values must be hex or `rgb()/rgba()`. Anything else is ignored, so a theme can never inject arbitrary CSS.
- Per-salon custom designs: `themes/<slug>.ts`, registered in `themes/index.ts` (a static registry, so no dynamic imports at runtime).
- Fonts are fixed (Poppins headings, Inter body, Noto Nastaliq Urdu) and loaded once via `next/font`; the theme controls colours, radius and glow.

## Phone numbers

- Only Pakistani **mobile** numbers (`3XXXXXXXXX` after the country code) are accepted, since alerts go to WhatsApp. Landlines and foreign numbers are rejected.

## Customer pages (Milestone 2)

- **Ticket page access:** the ticket id (a random UUID) is enough to *view* a ticket page, since it shows only public queue data. The access key (`?k=`, 192 random bits, stored only as a SHA-256 hash) is needed to **Leave queue**. This lets staff WhatsApp a `{link}` without ever storing the raw key.
- **Same phone joins again:** they get their existing ticket back, but without its key (we can't recover it from the hash), so they can watch it but can't cancel it from the new device. This does reveal to someone who types in another person's number that the number has a ticket and what its token is, but never any name.
- **Reopening `/s/[slug]`** on the same phone redirects back to the saved ticket only while it's still active today (waiting, called or in chair).
- **Join limits:** 10 joins per IP per salon per 10 minutes. The rate limiter fails open, so a database hiccup never blocks real customers.
- **Live updates:** the page re-fetches the whole public snapshot (salon, chairs, `tickets_today`) on any realtime change, debounced by 250 ms. Ticket deletes (Reset demo) can't be filtered by salon in Supabase Realtime, so any ticket delete triggers a re-fetch.
- **Alerts:** each alert ("get ready", "your turn") fires once per ticket; this is remembered in localStorage so reloads don't replay it. Sound needs a prior tap, so the Join button (and any tap on the ticket page) unlocks audio. Notifications use `new Notification()`; where a mobile browser only allows them from a service worker, the on-screen alert, chime and vibration still work.
- **Real average service time** is floored at 1 minute so very fast demo services don't produce "Now" for everyone.

## Staff dashboard (Milestone 3)

- **Staff UI is English only.** The Urdu toggle (Milestone 7) covers the customer-facing pages: join, ticket, TV display and poster.
- **Staff session cookie** `slq_staff_<slug>`: path `/s/<slug>`, httpOnly, SameSite=Lax, Secure in production, 12 h, signed with `SESSION_SECRET`, and it must carry the salon's id. PIN attempts (right or wrong) are limited to 5 per 10 minutes per IP and salon.
- **Done** works on a called ticket too (if staff skip **Started**); the service time then counts from the call.
- **Walk-ins can always be added**, even when the online queue is closed or full: staff decide who sits down.
- **Remove** marks a waiting ticket `cancelled` (shown under "No-show / left" in the stats).
- **WhatsApp buttons** are highlighted when a waiting customer is within `notify_when_ahead` of the front (or has been called) and hasn't been messaged yet. Tapping records `soon_alert_at` / `turn_alert_at` and the button then shows "✓ Sent hh:mm". Walk-ins without a phone get a disabled button.
- **Automatic WhatsApp (`meta_cloud_api`)** runs after each join, leave, advance, removal and walk-in (in `after()`, so it never slows the response). Each alert is claimed by setting its timestamp first, so it's sent at most once. If sending fails the claim is released so staff can still send it by hand. It expects approved templates `queue_soon` (name, token, salon, link) and `queue_turn` (token, chair).
- **Clock skew:** timers compare the device clock with database timestamps, so a device clock that's a few seconds off can make a timer briefly read 0:00. Negative values are clamped to zero.

## TV display and poster (Milestone 4)

- **QR colours are theme tokens** (`qrFg` / `qrBg`), defaulting to dark on white in both presets. QR codes must stay dark-on-light to scan reliably, so they aren't tied to the page background.
- **Display layout** is built for a 16:9 landscape TV: chairs on the left ("Now serving"; called tokens in the primary colour with "Please come in", in-chair tokens in green), and on the right the waiting count, the wait for someone joining now, the next 5 tokens and the join QR. Token size scales with the number of chairs so labels never wrap. A **Fullscreen** button hides itself once fullscreen. When the queue is closed the QR is hidden.
- **Poster** is always bilingual (English + Urdu) whatever the salon's default language, and always prints dark ink on white paper with the brand colour as accents, to save ink and stay readable. It's exactly A4 (`@page { size: A4; margin: 0 }`); "Background graphics" must be on in the print dialog for the colour bands.

## Owner console (Milestone 5)

- **Login:** `OWNER_PASSWORD` is compared in constant time (SHA-256 of both sides), limited to 5 attempts per 10 minutes per IP, then an owner session cookie (`slq_owner`, path `/`, 12 h, same signing as staff) is set.
- **Layout:** `/owner` lists salons with their join/admin/display/poster links (copy buttons) and a **New salon** form (name, slug, 6-digit staff PIN, number of chairs, named "Chair 1…N"). Each salon is edited at `/owner/s/<id>`.
- **Chairs are disabled, never deleted**, so past tickets keep their chair. A chair can't be disabled while a customer is called or in it.
- **Theme editor:** preset, one brand colour, optional individual colour overrides, corner radius and glow, with a live phone-sized preview. Only hex colours are offered by the pickers; translucent preset colours (dot grid, borders) follow the preset.
- **Logos:** PNG, JPG or WebP up to 1 MB (SVG is refused because it can carry scripts). Stored in the public `logos` bucket as `<salon id>/<timestamp>.<ext>`; the previous file is deleted on replace/remove. Server-action body limit raised to 2 MB for this.
- **Changing a slug** changes all links and QR codes and logs that salon's staff out (their cookie is scoped to the old path). The form warns about this.
- **Theme changes** reach open customer pages on their next reload (the theme is applied on the server); queue data stays live.
- **Not built:** deleting salons and toggling `is_demo` (not in the spec). The demo salon comes from the seed.

## Landing page and /demo (Milestone 6)

- **Landing page** (`/`) follows the video's story: rush hour → paper tokens → live queue → WhatsApp alert → straight to the chair, with **See live demo** and **Get this for your salon** (wa.me link to `NEXT_PUBLIC_SALES_WHATSAPP` with a pre-filled message; the button is hidden if the variable is empty). It's English only and fully static. The product is called "Live Queue" for now; rename it in `app/page.tsx` and `components/demo/demo-screen.tsx`.
- **/demo** always uses the salon with slug `demo`, and 404s unless it's flagged `is_demo`. Its three panels are real pages in iframes rendered at device size (phone 390px wide, dashboard 1180px, TV 1600×900) and scaled to fit, so they look like the real screens and stay live through realtime.
- **PIN-free staff panel:** `/demo/staff` sets a staff session for the demo salon only (refused unless `is_demo`) and redirects to its dashboard. The demo PIN is public anyway.
- **Simulate rush hour** first clears today's demo tickets and opens the queue. Then it fills every chair (services started 4–24 minutes ago), adds 3 walk-ins, then the phone's online ticket "Ali Raza" (4th in line, 3 ahead), then 2 more walk-ins: 8 walk-ins in total.
- **Auto-play** runs one step every 8 seconds: call someone to a free chair, or finish a random busy chair (which calls the next), or press Started on a called one; about 30% of steps also add a walk-in (up to 10 waiting). It never finishes the phone's own ticket, and it pauses itself once that customer is called, so the phone stays on "Your turn". Demo services are given realistic 12–25 minute start times so the wait estimates and stats look like a real salon.
- **Reset demo** deletes today's demo tickets and the day's token counter (tokens restart at A-1).
- **Server-side checks:** every demo action re-checks `is_demo` and is rate-limited (200 per 10 minutes per IP).
- The phone panel's ticket is remembered in localStorage, so reloading `/demo` mid-pitch keeps the phone on its ticket.

## Deployment

- **Vercel functions run in Seoul (`icn1`)**, set in `vercel.json`, because the Supabase project is in `ap-northeast-2` (Seoul). Every page does several database round trips, so keeping the server next to the database matters far more than its distance from the customer. If the Supabase project moves, change the region here to match.
