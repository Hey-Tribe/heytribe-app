import { watch } from "../../lib/api/_watch.js";
import { BillingBody, parseOr400 } from "../../lib/schemas.js";
// Premium billing with Stripe.
// GET  /api/billing                                  -> { enabled } (true once Stripe keys are set in Vercel)
// POST /api/billing { action: "checkout"|"portal", code } with the signed-in user's token
// Needs: STRIPE_SECRET_KEY, STRIPE_PRICE_ID (the $4.99/month price), NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
// Optional: STRIPE_PRICE_ID_YEARLY (the $39.99/year price). When set, people can pick yearly: POST { ..., plan: "year" }.
import { sbKey, sbUrl } from "../../lib/api/_sb.js";
const SITE = process.env.SITE_URL || "https://www.heytribe.app";

async function stripe(path, params) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") body.append(k, String(v));
  const r = await fetch("https://api.stripe.com/v1/" + path, {
    method: "POST",
    headers: { authorization: "Bearer " + process.env.STRIPE_SECRET_KEY, "content-type": "application/x-www-form-urlencoded" },
    body
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || "Stripe error");
  return j;
}

async function handler(req, res) {
  const enabled = !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);
  res.setHeader("cache-control", "no-store");
  const yearlyPrice = process.env.STRIPE_PRICE_ID_YEARLY || "";
  if (req.method === "GET") {
      const key = process.env.STRIPE_SECRET_KEY || "";
      const mode = /^(sk|rk)_live_/.test(key) ? "live" : /^(sk|rk)_test_/.test(key) ? "test" : null;
      return res.status(200).json({ enabled, yearly: enabled && !!yearlyPrice, mode });
    }
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!enabled) return res.status(503).json({ error: "Premium checkout opens soon." });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(400).json({ error: "Sign in first." });
  const input = parseOr400(BillingBody, req.body, res); if (!input) return;
  const { action, code, lang, plan } = input;
  if (code === "SAMPLE") return res.status(400).json({ error: "Sign in first." });

  const SB = sbUrl(), KEY = sbKey();
  const auth = { apikey: KEY, authorization: "Bearer " + token };
  const ur = await fetch(SB + "/auth/v1/user", { headers: auth }).catch(() => null);
  if (!ur || !ur.ok) return res.status(401).json({ error: "Please sign in again." });
  const user = await ur.json();
  // the subscriptions row is only readable by members of that tribe, so this doubles as the membership check
  const sr = await fetch(`${SB}/rest/v1/subscriptions?tribe_code=eq.${code}&select=status,trial_ends_at,stripe_customer_id`, { headers: auth }).catch(() => null);
  const rows = sr && sr.ok ? await sr.json() : [];
  if (!rows.length) return res.status(403).json({ error: "You're not in that tribe." });
  const sub = rows[0];

  try {
    if (action === "portal") {
      if (!sub.stripe_customer_id) return res.status(400).json({ error: "No billing account yet." });
      const s = await stripe("billing_portal/sessions", { customer: sub.stripe_customer_id, return_url: SITE + "/app/", locale: lang === "es" ? "es" : "auto" });
      return res.status(200).json({ url: s.url });
    }
    if (action !== "checkout") return res.status(400).json({ error: "Unknown action" });
    if (sub.status === "active" || sub.status === "comped") return res.status(409).json({ error: "Your tribe already has Premium." });
    const p = {
      mode: "subscription",
      "line_items[0][price]": plan === "year" && yearlyPrice ? yearlyPrice : process.env.STRIPE_PRICE_ID,
      "line_items[0][quantity]": 1,
      success_url: SITE + "/app/?billing=success",
      cancel_url: SITE + "/app/?billing=cancel",
      client_reference_id: code,
      "metadata[tribe_code]": code,
      "subscription_data[metadata][tribe_code]": code,
      "metadata[user_id]": user.id, // analytics only: PostHog id hey-tribe:<user id>
      "subscription_data[metadata][user_id]": user.id,
      "metadata[plan_interval]": plan === "year" && yearlyPrice ? "year" : "month",
      "subscription_data[metadata][plan_interval]": plan === "year" && yearlyPrice ? "year" : "month",
      allow_promotion_codes: "true",
      locale: lang === "es" ? "es" : "auto"
    };
    if (sub.stripe_customer_id) p.customer = sub.stripe_customer_id; else p.customer_email = user.email;
    // upgrading during the free trial: keep the remaining trial days, first charge when the trial ends
    const end = sub.status === "trialing" && sub.trial_ends_at ? Math.floor(new Date(sub.trial_ends_at).getTime() / 1000) : 0;
    if (end > Date.now() / 1000 + 49 * 3600) p["subscription_data[trial_end]"] = end;
    const s = await stripe("checkout/sessions", p);
    return res.status(200).json({ url: s.url });
  } catch (e) {
    return res.status(502).json({ error: "Couldn't reach the payment service. Try again in a minute." });
  }
}

export default watch(handler);
