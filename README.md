# Gullak

Scan-and-win coupons for small shops: chai tapris, kirana stores, momo stalls and salons.

A customer scans the QR on the shop's poster, lands on today's prizes and their real odds, and plays a 10-second game (a chakri wheel, a scratch patti, or a coin toss into a clay gullak). The server decides and signs the result before any animation starts. A winning coupon drops as a brass coin into a gullak on the customer's phone, with no app and no phone number. At the counter, the staff member enters a 4 or 6-digit PIN, reads the coupon's code or QR, checks the seal and taps Mark as given. The owner sets prizes and real odds, sees the day's numbers, prints the poster and sends comeback notes to regulars.

Live: https://gullak-dukaan.vercel.app · Try it without signing up: https://gullak-dukaan.vercel.app/demo

## Features

**For the customer (`/s/<shop>`)**
- The page opens straight on a board of today's prizes with their real odds, the stock left and any minimum bill, and a Play button. A switch at the top picks हिंदी, Hinglish or English.
- In the toss game the board marks the prizes that need 1 or 3 hits. The full rules and odds are printed at `/s/<shop>/niyam`.
- Three games. Chakri: the segment sizes are the real probabilities, and the wheel starts turning on the first tap. Lottery patti: you scratch the foil with your finger. Gullak toss: a skill game where hits unlock higher prize tiers, and the server replays the physics.
- Each result is signed with the shop's Ed25519 key, then checked in the browser and again at the counter.
- The gullak wallet (`/w`) keeps coupons in IndexedDB, so it opens offline. A coupon screen for the counter shows the date and time it is valid until, and you can move coupons to another phone with a one-time code.
- "Dost ko bhejo": a gift slip for a friend. It only turns into a game at the same shop.
- Links forwarded on WhatsApp arrive as drawn previews, not bare addresses. A gift slip shows a shagun lifafa with the shop's name and city and the last day it works, and turns into an opened envelope ("Lifafa khul chuka") once a friend keeps it, plays it or it expires. A shop link shows the shop's own stall in its palette, and a comeback link shows the same stall with "Aapke liye ek khel wapas", never the customer's name or number.
- A sealed win ends in a short burst shaped like the prize: chai cups for a free chai, mithai for a sweet, brass coins for money off, marigolds for anything else. Keeping a friend's lifafa gets a small marigold puff. A loss gets none, and reduced motion turns it off.
- Lite mode switches on by itself on slow phones. With reduced motion turned on, the result appears without any animation.

**For the staff (`/counter`)**
- PIN login for each staff member. Wrong PINs slow down only the phone or network that typed them, so a stranger cannot lock the shop out. Guesses from phones that never signed in at a shop also share one hourly limit for that shop, and a counter phone that signed in before is never held back by it.
- Look up a coupon by its 7-character code (with a check character) or by scanning its QR with the camera. The screen shows the seal, the prize, the minimum bill and how many times this customer has visited.
- A Mark as given button with a 10-second undo. A coupon that was already used shows who gave it and when.
- Live QR (`/counter/live`): a code that changes every minute. Owners can require it so a photo of the poster does not work at home.

**For the owner (`/dukaan/<shop>`)**
- Prizes with their stock and odds: change them with the labelled Stock and Odds buttons or drag the handles on the wheel. A cost check in plain words shows the cost per 100 plays against the daily budget and how many days the stock lasts. A failed save puts the odds back on screen.
- Campaign settings: the game, open hours (a window like 6 pm to 1 am works too), plays per day, week or campaign, the game's last day (with a warning 3 days before it ends), a daily prize budget, Live QR, a skill-only mode, and an optional soft geofence.
- Stats: a calendar, the scan to play to win to stamp funnel, busy hours, repeat customers and a CSV export.
- Regulars: customers who stopped coming, each with a one-tap WhatsApp comeback note that the owner sends from their own phone. Phone numbers are stored only with consent, encrypted.
- A poster bench with A4, A5, table tent, sticker and WhatsApp status sizes in 7 languages. The poster's QR is checked before download, and the PDF carries a vector QR.
- Staff PINs, an Activity page of blocked plays and every prize given, signing-key rotation, and shop deletion.
- Every change saves at once and can be undone for 6 seconds. Edits from two phones at the same time are caught with version checks.

**Under the hood**
- Postgres row level security on every shop table. The app connects as a role that cannot bypass it.
- Proof-of-work and per-network token buckets on play (a network is one IPv4 address or one IPv6 /64), IP addresses kept only as daily HMACs, one play per phone per period even if the owner changes the period mid-way, and one scan and one view of the prize board per phone per shop per day.
- Stats count in shop hours (Asia/Kolkata). A real prize counts as a win; the small prize that never runs out is counted on its own, still adds to the rupees given, and is always given, even after the day's budget is used up.
- No page can be framed by another site (`frame-ancestors 'none'`).

## Stack

- Next.js 16 (App Router, React 19, TypeScript), Tailwind CSS 4 for the base layer, hand-drawn SVG and canvas for the art
- Neon serverless Postgres (`@neondatabase/serverless`)
- `node:crypto` for Ed25519 coupon seals, AES-256-GCM for phone numbers and scrypt for passwords and PINs
- `qrcode`, `jsqr` and `pdf-lib` for posters and scanning
- `next/og` for the link previews (`/og`, `/g/<slip>/og`, `/s/<shop>/og`), drawn in the app's own fonts from Google Fonts
- `canvas-confetti` for the win burst, loaded only after a win and drawn in a worker
- Vercel for hosting and the daily cron (`vercel.json`)

## Run it free

Everything runs on free tiers: Vercel Hobby, Neon Free and GitHub. No card is needed.

1. **Database.** Create a free Neon project. In its SQL editor, create the app role. Row level security applies to this role because it has no `BYPASSRLS`:
   ```sql
   create role gullak_app login password '<a long random password>';
   grant usage, create on schema public to gullak_app;
   alter default privileges in schema public grant select, insert, update, delete on tables to gullak_app;
   alter default privileges in schema public grant usage, select on sequences to gullak_app;
   ```
2. **Environment.** Copy `.env.example` to `.env.local` and fill it in:
   - `DATABASE_URL`: the connection string for `gullak_app`
   - `DATABASE_URL_OWNER`: the owner connection string, used only by the migration script
   - `APP_SECRET`, `APP_DATA_KEY`, `SIGNING_KEK`, `CRON_SECRET`: four different random strings. To make one, run `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
   - `NEXT_PUBLIC_SITE_URL`: the site's public address, for example `https://your-app.vercel.app`
3. **Schema.** Install the packages with `pnpm install`, then run `pnpm migrate`. Each file in `migrations/` is applied once, in order, and recorded in `schema_migrations`.
4. **Deploy.** Import the repo into Vercel (Hobby plan), add the same environment variables, and deploy. The cron in `vercel.json` runs once a day. It clears expired demo sandboxes with their events, old rate-limit rows and expired transfer codes, ends finished campaigns and rebuilds the public demo shop. Each step runs on its own, so one failure never blocks the rest. Monthly event partitions are created by migrations, which run as the owner role; any event outside them lands in a default partition.
5. **Local development (optional).** Run `pnpm dev`, then open http://localhost:3720.

## Where things live

- `app/`: pages and the `/api/v1` routes
- `lib/server/`: game logic (`game.ts`), counter (`counter.ts`), stats rollup (`stats.ts`), wallet and shop setup
- `lib/`: crypto, sessions, time (Asia/Kolkata), the shared art generators and the QR reader
- `components/customer`, `components/staff`, `components/owner`, `components/lane`: the customer, staff, owner and landing-page screens
- `migrations/`: SQL schema, applied by `scripts/migrate.mjs`

Gullak is a demo product by Rutvi Rupani. Sharma Ji Ki Tapri is not a real shop.
