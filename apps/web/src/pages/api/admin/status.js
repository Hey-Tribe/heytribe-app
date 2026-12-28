import { watch } from "../../../lib/api/_watch.js";
import { requireAdmin } from "../../../lib/api/_admin.js";
import { sbUrl } from "../../../lib/api/_sb.js";

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
  const auth = await requireAdmin(req, ["owner", "admin", "support", "marketing", "readonly"]);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const on = k => !!process.env[k];
  const stripeKey = process.env.STRIPE_SECRET_KEY || "";
  const mode = /^(sk|rk)_live_/.test(stripeKey) ? "live" : /^(sk|rk)_test_/.test(stripeKey) ? "test" : null;
  let health = { ok: false, database: false };
  try {
    const r = await fetch(`${sbUrl()}/rest/v1/tribes?select=code&code=eq.SAMPLE`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "" },
      signal: AbortSignal.timeout(5000)
    });
    health = { ok: r.ok, database: r.ok };
  } catch (e) {
    health = { ok: false, database: false };
  }
  res.status(200).json({
    health,
    billing: {
      enabled: on("STRIPE_SECRET_KEY") && on("STRIPE_PRICE_ID"),
      yearly: on("STRIPE_PRICE_ID_YEARLY"),
      mode
    },
    configured: {
      email: on("RESEND_API_KEY"),
      web_push: on("VAPID_PRIVATE_KEY"),
      apple_push: on("APNS_KEY_P8"),
      android_push: on("FCM_SERVICE_ACCOUNT"),
      stripe: on("STRIPE_SECRET_KEY") && on("STRIPE_PRICE_ID"),
      stripe_yearly: on("STRIPE_PRICE_ID_YEARLY"),
      stripe_webhook: on("STRIPE_WEBHOOK_SECRET"),
      billing_sync: on("BILLING_SYNC_SECRET"),
      cron: on("CRON_SECRET"),
      apple_signin: on("APPLE_SIGNIN_KEY_P8") && on("APPLE_SIGNIN_KEY_ID"),
      google_play: on("GOOGLE_PLAY_SERVICE_ACCOUNT"),
      revenuecat: on("REVENUECAT_WEBHOOK_SECRET"),
      secret_key: !!(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
      backup_db: on("SUPABASE_DB_URL"),
      backup_pass: on("BACKUP_PASSPHRASE")
    }
  });
}

export default watch(handler);
