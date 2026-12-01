// Sentry settings shared by the browser, the server and the edge (src/instrumentation*.js).
// Release = the deploy's commit (set by withSentryConfig in next.config.mjs), so each deploy is its own release
// and the uploaded source maps match it. No personal data: no IPs, cookies or user details.
export function sentryOptions(dsn, extra = {}) {
  return {
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
    sendDefaultPii: false,
    tracesSampleRate: 0,
    initialScope: { tags: { app: "hey-tribe", ...(extra.tags || {}) } },
    ...extra.options
  };
}
