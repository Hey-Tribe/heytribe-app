# HeyTribe repo notes

A pnpm + Turborepo monorepo (the Squared Away Labs stack layout):
- `apps/web`: the Next.js app (App Router) — website, `/app`, `/admin`, `/sitter`, API routes. All paths below are inside it.
- `apps/mobile`: the Expo phone app (iOS and Android, same bundle IDs as before). EAS profiles development, preview,
  production; builds from GitHub › Actions › "Phone apps (EAS)". Reminders go through Expo push.
- `packages/shared`: generated Supabase types (`src/database.types.ts`), Zod schemas, constants, analytics event names.
- `packages/api`: `createApi(supabaseClient)` plus the TanStack Query keys and hooks both apps use.
- `packages/ui-tokens`: colours, type and spacing; `packages/config`: shared TypeScript and lint settings.

`pnpm install` once, then `pnpm dev` (web), `pnpm check` (lint, type check, unit tests everywhere), `pnpm build`.
Vercel builds `apps/web` (Root Directory) with pnpm.

## Layout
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

## The app, admin and sitter pages are React
- `/app` is `src/tribe/` (entry `App.jsx`, page and head in `src/app/(tribe)/app/`). `core.js` holds the shared state
  (`S` family data, `UI` screen, `G` everything else) and `render()`; screens are in `views/`, sheets in `sheets.jsx` and
  `cards.jsx`, taps and forms in `actions.jsx` (buttons carry `data-act`/`data-go`, forms `data-form`), Supabase start-up
  in `boot.jsx`. Styles: `src/tribe/app.css`. Keep the markup and class names: the CSS depends on them.
- Open a sheet with `openSheet(() => <... />)` (a function, so it redraws with the state).
- `/admin` is `src/admin/Admin.jsx` (+ `admin.css`); `/sitter` is `src/sitter/SitterSheet.jsx` (+ `sitter.css`).
- The offline cache is `public/app/sw.js`; bump `CACHE` when its file list changes.

## Site
- Spanish text lives in `public/i18n/es-site.json`. Spanish pages are built into `content/es/` from the English pages.
  After editing a page listed in `tools/build-es.mjs` or the Spanish text, run `pnpm --filter @heytribe/web build:es` (it also rebuilds
  `public/sitemap.xml`). Never edit `content/es/` by hand.
- After adding or removing a public page, run `pnpm --filter @heytribe/web sitemap`.
- Fonts are self-hosted in `public/assets/fonts/`.

## Checks before each commit
- `pnpm check`, `pnpm build`, then `pnpm start` and `SITE_URL=http://localhost:3000 pnpm test:e2e`.

## Database
- Schema changes are new files in `supabase/migrations/` (see `supabase/README.md`), applied to production with the
  same SQL. Then regenerate `packages/shared/src/database.types.ts` and run `npx supabase@2 test db`.
