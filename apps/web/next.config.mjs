// HeyTribe on Next.js. Website pages come from content/ (see src/lib/pages.js); the app, admin and sitter pages are
// React (src/tribe, src/admin, src/sitter); styles, scripts and images are static files in public/. Security headers and redirects stay in vercel.json.
// Three Vercel projects build this repo: app (app.heytribe.app) holds every server key and runs the server functions;
// site (www.heytribe.app) and admin (admin.heytribe.app) set HT_API_ORIGIN=https://app.heytribe.app and pass their
// /api/... calls to it, so keys live in one project and every public address stays the same.
import { withSentryConfig } from "@sentry/nextjs/config";
const API = (process.env.HT_API_ORIGIN || "").replace(/\/+$/, "");

/** @type {import('next').NextConfig} */
const config = {
  // the shared workspace packages ship TypeScript source; Next compiles them with the app
  transpilePackages: ["@heytribe/shared", "@heytribe/api", "@heytribe/ui-tokens"],
  // extensionless marketing addresses (/privacy, /es/privacy, ...) redirect to the .html page, see redirects() below
  // page addresses end in .html and the Spanish home is /es/, so don't add or strip trailing slashes
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  outputFileTracingIncludes: { "/**": ["./content/**/*.html"] },
  async redirects() {
    // clean URLs: extensionless marketing pages (e.g. /privacy, /terms, /pricing, /es/privacy) go to their .html
    // page, which stays the canonical address in the sitemap. App, admin, sitter and API paths are left alone.
    return [
      { source: "/:page(about|after-dinner-cleanup|after-school-routine|allowance-and-chores|baby-checkup-records|baby-gear-first-year|baby-log-tips|babyproofing-checklist|back-to-work-after-baby|backpack-and-gear-station|bedtime-routine-guide|birthday-party-planning|blended-family-organization|blog|carpool-organization|chore-generator|chore-rotation-schedule|chores-for-teenagers|chores-for-toddlers|chores-when-both-parents-work|chores-without-nagging|color-coding-calendar|compare-family-apps|contact|cooking-with-kids|daily-tidy-routine|date-night-planning|daycare-search-paperwork|decluttering-with-kids|delete-account|diaper-bag-checklist|emergency-kit-checklist|extracurricular-decisions|family-breakfast-routine|family-command-center|family-document-organization|family-emergency-plan|family-phone-agreement|family-traditions|family-vacation-planning|feature-baby-log|feature-calendar|feature-chores|feature-contacts|feature-countdowns|feature-dinner-menu|feature-documents|feature-family-sharing|feature-fridge|feature-health|feature-home-bills|feature-kid-view|feature-lists|feature-routines|feature-school|feature-sitter-sheet|feature-today|feature-trips|features|first-time-sitter-baby|free-vs-premium|freezer-meals|grandparent-care-coordination|grocery-budget-for-families|guide-family-calendar|guide-new-baby-organized|guide-school-sports-season|guide-shared-shopping-list|guide-split-chores-fairly|guide-two-households|guides|help|hey-tribe|high-school-planning-calendar|hiring-a-babysitter|holiday-planning-calendar|home-maintenance-schedule|homework-routine|hospital-bag-checklist|hosting-guests-checklist|household-bills-system|join|kids-own-calendar|leftover-plan|licenses|login|long-distance-family|meal-prep-for-families|medicine-cabinet-organization|monthly-family-planning|morning-routine-for-kids|moving-with-kids-checklist|multiple-kids-activities|overscheduled-family|packing-for-kids|pantry-staples|paper-clutter-system|parent-teacher-conference-prep|pet-care-chores-for-kids|pet-care-schedule|picky-eater-dinners|post-chore-charts|post-mental-load|post-sunday-reset|potty-training-organization|pricing|printables|privacy|privacy-for-families|receipts-and-warranties|reduce-food-waste|reward-systems-for-kids|road-trip-with-kids|school-lunch-system|school-morning-rush|school-paperwork-system|screen-time-schedule|seasonal-home-checklist|sharing-night-duty|shared-family-calendar-app-guide|shared-packing-list-for-families|sleepover-logistics|snack-station|subscription-audit|summer-schedule|teach-kids-laundry|teach-kids-time-management|teen-driving-agreements|teen-schedule-agreements|templates|terms|thanks|theme-night-dinners|toddler-routines|travel-document-reminders|traveling-with-baby|weekend-planning|weekly-cleaning-schedule|weekly-dinner-planning|weekly-family-meeting|what-documents-to-keep)", destination: "/:page.html", permanent: true },
      { source: "/es/:page(about|blog|contact|delete-account|feature-baby-log|feature-calendar|feature-chores|feature-contacts|feature-countdowns|feature-dinner-menu|feature-documents|feature-family-sharing|feature-fridge|feature-health|feature-home-bills|feature-kid-view|feature-lists|feature-routines|feature-school|feature-sitter-sheet|feature-today|feature-trips|features|help|hey-tribe|join|licenses|login|post-chore-charts|post-mental-load|post-sunday-reset|pricing|privacy|terms)", destination: "/es/:page.html", permanent: true }
    ];
  },
  async rewrites() {
    return {
      beforeFiles: API ? [{ source: "/api/:path*", destination: `${API}/api/:path*` }] : [],
      afterFiles: [
        { source: "/es/", destination: "/es" },
        { source: "/index.html", destination: "/" },
        { source: "/.well-known/apple-app-site-association", destination: `${API}/api/aasa` },
        { source: "/.well-known/assetlinks.json", destination: `${API}/api/assetlinks` }
      ],
      fallback: []
    };
  }
};

// Sentry: one release per deploy (the commit), source maps uploaded during the Vercel build and then removed
// from the public files. Upload needs SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT; without them the build
// still works and only the upload is skipped.
export default withSentryConfig(config, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  release: { name: process.env.VERCEL_GIT_COMMIT_SHA || undefined },
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN, deleteSourcemapsAfterUpload: true },
  silent: !process.env.CI,
  telemetry: false
});
