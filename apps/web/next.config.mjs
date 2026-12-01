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
  // page addresses end in .html and the Spanish home is /es/, so don't add or strip trailing slashes
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  outputFileTracingIncludes: { "/**": ["./content/**/*.html"] },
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
