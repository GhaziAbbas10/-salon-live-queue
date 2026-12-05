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
