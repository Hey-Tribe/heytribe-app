# Hey Tribe: Repo Instructions

@docs/STANDARD.md

The shared standard above applies in full. This file adds what's specific to Hey Tribe.
Where the two disagree, this file wins. The working notes further down (kept from the previous
CLAUDE.md) still apply, including the checks before each commit.

## What this app is

A shared family organiser ("tribe"): parents, carers and sitters share one family's routines, reminders,
documents and a sitter sheet, on the web and the phone. B2C, free with a paid Premium plan.

## Where things run

| Surface | URL | Vercel project (team Hey Tribe) | Folder |
|---|---|---|---|
| Marketing site | heytribe.app (redirects to www.heytribe.app) | `heytribe-site` | `apps/web` (one Next.js app serves all three hosts) |
| App | app.heytribe.app (app at `/app`) | `heytribe` (holds every server key) | `apps/web` |
| Admin | admin.heytribe.app | `heytribe-admin` | `apps/web` (`src/admin`, routed by `src/middleware.js`) |
| Phone app | not released | EAS project `22857876-d5ee-41b1-9e55-90c106eab2c9` | `apps/mobile` (Expo SDK 58) |

- **GitHub:** `Hey-Tribe/heytribe-app`
- **Supabase project:** `ayafbypcbsfmqckuwqom`. Never point this app at any other project.
- **Email from:** hello@heytribe.app (Resend; DKIM, SPF and DMARC records are in place)
- **Stripe account:** Hey Tribe production uses live mode on Squared Away Labs LLC (verified Dec 27, 2026; `STRIPE_PRICE_ID`, `STRIPE_PRICE_ID_YEARLY` on the `heytribe` project). `GET https://app.heytribe.app/api/billing` reports the current mode. Use test mode for development and testing.
- **RevenueCat project:** none. iPhone and Android purchases go straight through StoreKit (`apple_sync`) and Google Play Billing (`google_sync`); all three paths write `subscriptions`
- **PostHog `app` value:** `hey-tribe`
- **Supabase plan:** Free (not confirmed from here). **Backups:** backup workflow (`.github/workflows/backup.yml`, daily, restores into a fresh database and compares row counts). **Last test restore:** never (the workflow is waiting on its two secrets)
- **Paying customers yet:** no (4 trials, none paid through Stripe), so no staging

**Before going live:** the app must pass `docs/LAUNCH-CHECK.md` (every item PASS or N/A with a reason), with results saved to `docs/LAUNCH-REPORT.md`. Run it again before every major release.

## Where this app differs from the standard

| Gap | Now or later |
|---|---|
| Backups were missing | Fixed 11 Dec 2026: workflow added, waiting on `SUPABASE_DB_URL` and `BACKUP_PASSPHRASE` |
| Phone purchases call StoreKit and Play Billing directly, not RevenueCat | Later: roadmap ("Move phone purchases to RevenueCat") |
| One Next.js app (`apps/web`) serves marketing, app and admin; no `apps/marketing` or `apps/admin` | Later: roadmap |
| Web app is JavaScript (`.js`/`.jsx`), not TypeScript; marketing pages are HTML in `content/` | Later: roadmap |
| Email templates are not React Email | Later: roadmap |
| No Playwright sign-up/checkout coverage in CI and no Maestro tests for the phone app | Later: roadmap |
| Older `admin_*` and feed functions take `p_secret` and are callable through the API (security advisor warnings) | Deliberate: each checks the secret first; covered by `supabase/tests` |
| Admin audit trigger had a mutable search_path | Fixed 11 Dec 2026 (`20261211220000_audit_trigger_search_path.sql`) |
| Leaked-password protection off in Supabase Auth | Later (needs Pro) |

Already on the standard: pnpm and Turborepo, Expo app with EAS, RLS on every table with pgTAP tests in CI,
new Supabase keys, CI running lint, typecheck, Vitest, build and database tests, Sentry, PostHog with `app`,
GA4, uptime check every 5 minutes, Vercel Cron for reminders and daily metrics (pg_cron jobs removed).

## Data model

`tribes` (one family, keyed by `code`) → `memberships` (who belongs, with role) → `docs`, `sitter_links`,
`calendar_feeds`, `push_subscriptions`. Billing: `subscriptions` (one row per tribe, the single source of
Premium). Support: `tickets`, `ticket_messages`, `saved_replies`. Admin: `admin_emails`, `admin_audit_log`,
`campaigns`, `announcements`, `roadmap_items`, `app_daily_metrics`, `marketing_spend_daily`. RLS helpers:
`is_member(code)`, `is_parent(code)`, `can_read(code)`, `is_admin()`.

## Plans and pricing

- **Free:** one tribe, the basics.
- **Premium:** $4.99 a month or $39.99 a year, with a free trial. Prices live in Stripe (`STRIPE_PRICE_ID*`),
  App Store (`APPLE_PRODUCT_ID*`) and Play Console (`GOOGLE_PLAY_PACKAGE`); copy in `content/pricing.html`.

## Key events (PostHog)

`signed_up`, `signed_in`, `onboarding_completed`, `activated`, `key_action`, `paywall_viewed`, `trial_started`,
`subscribed`, `subscription_canceled`, `invite_sent`, `feedback_sent`. The list lives in `packages/shared/src/events.ts`.

## Things to watch out for

- Migrations applied through the Supabase connector get a clock-time version; rename the ledger row to the
  file's version afterwards.
- Add new server keys to the `heytribe` Vercel project only; the other two forward `/api` to it.

---

## Working notes (kept from the previous CLAUDE.md)


A pnpm + Turborepo monorepo (the Squared Away Labs stack layout):
- `apps/web`: the Next.js app (App Router) — website, `/app`, `/admin`, `/sitter`, API routes. All paths below are inside it.
- `apps/mobile`: the Expo phone app (iOS and Android, same bundle IDs as before). EAS profiles development, preview,
  production; builds from GitHub › Actions › "Phone apps (EAS)". Reminders go through Expo push.
- `packages/shared`: generated Supabase types (`src/database.types.ts`), Zod schemas, constants, analytics event names.
- `packages/api`: `createApi(supabaseClient)` plus the TanStack Query keys and hooks both apps use.
- `packages/ui-tokens`: colours, type and spacing; `packages/config`: shared TypeScript and lint settings.

`pnpm install` once, then `pnpm dev` (web), `pnpm check` (lint, type check, unit tests everywhere), `pnpm build`.
Vercel builds `apps/web` (Root Directory) with pnpm.

### Layout
- `content/*.html` and `content/es/*.html`: the website pages, still authored as HTML. Next.js serves each one at its
  old address (`/pricing.html`, `/es/pricing.html`) through `src/app/(en)` and `src/app/(es)`; see `src/lib/pages.js`.
- `public/`: everything served as a file: styles, scripts, images, fonts, `sitemap.xml`, `robots.txt`, and the app's
  settings, icons, translations and offline cache (`public/app`).
- `src/pages/api/*.js`: server functions at `/api/...` (same handlers as before). Shared server code in `src/lib/api/`.
  The Stripe webhook is a route handler in `src/app/api/stripe-webhook/route.js`.
- Security headers and redirects live in `vercel.json`; rewrites (`.well-known`, API) in
  `next.config.mjs`. The admin host is routed by `src/middleware.js`.
- Three Vercel projects build this repo. **heytribe** (app.heytribe.app) holds every server key and runs the server
  functions. **heytribe-site** (www.heytribe.app, heytribe.app) and **heytribe-admin** (admin.heytribe.app) set
  `HT_API_ORIGIN=https://app.heytribe.app`, so their `/api/...` and `.well-known` calls go to the app project.
  Add new server keys to the heytribe project only.

### The app, admin and sitter pages are React
- `/app` is `src/tribe/` (entry `App.jsx`, page and head in `src/app/(tribe)/app/`). `core.js` holds the shared state
  (`S` family data, `UI` screen, `G` everything else) and `render()`; screens are in `views/`, sheets in `sheets.jsx` and
  `cards.jsx`, taps and forms in `actions.jsx` (buttons carry `data-act`/`data-go`, forms `data-form`), Supabase start-up
  in `boot.jsx`. Styles: `src/tribe/app.css`. Keep the markup and class names: the CSS depends on them.
- Open a sheet with `openSheet(() => <... />)` (a function, so it redraws with the state).
- `/admin` is `src/admin/Admin.jsx` (+ `admin.css`); `/sitter` is `src/sitter/SitterSheet.jsx` (+ `sitter.css`).
- The offline cache is `public/app/sw.js`; bump `CACHE` when its file list changes.

### Site
- Spanish text lives in `public/i18n/es-site.json`. Spanish pages are built into `content/es/` from the English pages.
  After editing a page listed in `tools/build-es.mjs` or the Spanish text, run `pnpm --filter @heytribe/web build:es` (it also rebuilds
  `public/sitemap.xml`). Never edit `content/es/` by hand.
- After adding or removing a public page, run `pnpm --filter @heytribe/web sitemap`.
- Fonts are self-hosted in `public/assets/fonts/`.

### Checks before each commit
- `pnpm check`, `pnpm build`, then `pnpm start` and `SITE_URL=http://localhost:3000 pnpm test:e2e`.

### Database
- Schema changes are new files in `supabase/migrations/` (see `supabase/README.md`), applied to production with the
  same SQL. Then regenerate `packages/shared/src/database.types.ts` and run `npx supabase@2 test db`.
