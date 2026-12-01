// /app/config.js: the browser settings for the app, admin and sitter pages (window.HEYTRIBE).
// Built from the environment so a preview or a test run can point at another Supabase project
// (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY); production values are the defaults.
// Everything here is public by design: the publishable key is meant for browsers.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SENTRY_DSN } from "@heytribe/shared/constants";

export const dynamic = "force-static";
const VAPID = "BF98FzITXaMSmtQTT-ykMkcXDyVJUwgxRenmuRZ-MjL90ZNytQhtdAUFyXUqvmKC2w-zE6ZTSdY5RbcvAiJaPsc";

export function GET() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY;
  const cfg = {
    sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN || SENTRY_DSN,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL,
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY || VAPID,
    supabaseKey: key,
    // Old name, kept so app versions still cached on phones keep working. Remove after December 2026.
    supabaseAnonKey: key
  };
  return new Response(`// Public settings for the browser (generated).\nwindow.HEYTRIBE = ${JSON.stringify(cfg, null, 2)};\n`, {
    headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate" }
  });
}
