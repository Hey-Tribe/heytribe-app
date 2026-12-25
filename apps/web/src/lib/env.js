// Server settings, checked with Zod when the server starts (src/instrumentation.js) so a missing or
// malformed value fails loudly in the logs instead of breaking one feature later.
// Only the Supabase address and publishable key are required everywhere; the rest are checked when set,
// because the Site and Admin projects send their /api calls to the App project and don't hold its keys.
import { z } from "zod";

const optional = s => s.optional().or(z.literal("").transform(() => undefined));

export const ServerEnv = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().startsWith("sb_publishable_"),
  SUPABASE_SECRET_KEY: optional(z.string().startsWith("sb_secret_")),
  NEXT_PUBLIC_POSTHOG_KEY: optional(z.string().startsWith("phc_")),
  NEXT_PUBLIC_POSTHOG_HOST: optional(z.string().url()),
  NEXT_PUBLIC_SENTRY_DSN: optional(z.string().url()),
  SENTRY_DSN: optional(z.string().url()),
  CRON_SECRET: optional(z.string().min(16)),
  BILLING_SYNC_SECRET: optional(z.string().min(16)),
  STRIPE_SECRET_KEY: optional(z.string().regex(/^(sk|rk)_(live|test)_/)),
  STRIPE_PRICE_ID: optional(z.string().startsWith("price_")),
  STRIPE_PRICE_ID_YEARLY: optional(z.string().startsWith("price_")),
  STRIPE_WEBHOOK_SECRET: optional(z.string().startsWith("whsec_")),
  RESEND_API_KEY: optional(z.string().startsWith("re_")),
  EMAIL_FROM: optional(z.string().includes("@")),
  VAPID_PUBLIC_KEY: optional(z.string().min(40)),
  VAPID_PRIVATE_KEY: optional(z.string().min(20)),
  ANTHROPIC_API_KEY: optional(z.string().startsWith("sk-ant-")),
  HT_API_ORIGIN: optional(z.string().url()),
  SITE_URL: optional(z.string().url()),
  GOOGLE_PLAY_SERVICE_ACCOUNT: optional(z.string().includes("private_key")),
  GOOGLE_RTDN_SECRET: optional(z.string().min(16)),
  REVENUECAT_WEBHOOK_SECRET: optional(z.string().min(16)),
  EXPO_ACCESS_TOKEN: optional(z.string().min(20)),
  MIN_SUPPORTED_APP_VERSION: optional(z.string().regex(/^\d{1,3}(\.\d{1,3}){0,2}$/))
});

// The two values every server call needs. Checked on their own, so a wrong optional value (say a mistyped
// Stripe price) is reported at start-up but never stops the database calls.
const Required = ServerEnv.pick({ NEXT_PUBLIC_SUPABASE_URL: true, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: true });
const describe = issues => issues.map(i => `  ${i.path.join(".")}: ${i.message}`).join("\n");

let cached = null;
export function env() {
  if (cached) return cached;
  const r = Required.safeParse(process.env);
  if (!r.success) throw new Error("Server settings are missing or wrong:\n" + describe(r.error.issues));
  cached = r.data;
  return cached;
}
// Every setting, for start-up: { ok, required, problems }. required is false when only optional values are wrong.
export function checkEnv(source = process.env) {
  const all = ServerEnv.safeParse(source);
  if (all.success) return { ok: true, required: true, problems: "" };
  return { ok: false, required: Required.safeParse(source).success, problems: describe(all.error.issues) };
}
export const sbUrl = () => env().NEXT_PUBLIC_SUPABASE_URL;
export const sbPublishableKey = () => env().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// for tests
export const resetEnv = () => { cached = null; };
