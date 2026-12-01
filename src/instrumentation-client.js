// Browser error reporting (@sentry/nextjs) for the website, the app, admin and sitter pages.
// Platform is web, or ios/android inside the store apps. Open any page with ?sentry-test=1 to send one test error.
import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./lib/sentry-options.js";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  const c = typeof window !== "undefined" && window.Capacitor;
  const p = c && c.getPlatform && c.getPlatform();
  Sentry.init(sentryOptions(dsn, { tags: { platform: p === "ios" || p === "android" ? p : "web" } }));
  if (/[?&]sentry-test=1\b/.test(location.search)) setTimeout(() => { throw new Error("HeyTribe web Sentry test error (deliberate)"); }, 0);
}
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
