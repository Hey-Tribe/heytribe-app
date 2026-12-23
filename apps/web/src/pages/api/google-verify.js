import { capture } from "../../lib/api/_posthog.js";
import { watch } from "../../lib/api/_watch.js";
import { GoogleVerifyBody, parseOr400 } from "../../lib/schemas.js";
// Premium bought in the Android app. After a purchase or "Restore purchases", the app posts the Play purchase
// token here: POST { token, code } with the signed-in user's token. The purchase is confirmed with Google,
// tied to this login (the app sets the obfuscated account id to the HeyTribe user id), and saved to the family.
import { sbKey, sbUrl } from "../../lib/api/_sb.js";
import { googleReady, verifyPurchase, googleSync, isPremiumProduct, productInterval } from "../../lib/api/_google.js";

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!googleReady()) return res.status(503).json({ error: "Premium isn't set up yet on Android." });
  const auth0 = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!auth0) return res.status(400).json({ error: "Sign in first." });
  const input = parseOr400(GoogleVerifyBody, req.body, res); if (!input) return;
  const { token, code } = input;
  if (code === "SAMPLE") return res.status(400).json({ error: "Sign in first." });

  let p;
  try { p = await verifyPurchase(token); } catch (e) { return res.status(400).json({ error: "We couldn't confirm that purchase with Google Play." }); }
  if (!isPremiumProduct(p.productId) || !p.order) return res.status(400).json({ error: "That isn't a HeyTribe Premium purchase." });

  const SB = sbUrl(), auth = { apikey: sbKey(), authorization: "Bearer " + auth0 };
  const ur = await fetch(SB + "/auth/v1/user", { headers: auth }).catch(() => null);
  if (!ur || !ur.ok) return res.status(401).json({ error: "Please sign in again." });
  const user = await ur.json();
  if (p.accountId && String(p.accountId).toLowerCase() !== String(user.id).toLowerCase()) return res.status(403).json({ error: "This purchase belongs to a different HeyTribe login." });
  const sr = await fetch(`${SB}/rest/v1/subscriptions?tribe_code=eq.${code}&select=status`, { headers: auth }).catch(() => null);
  const rows = sr && sr.ok ? await sr.json() : [];
  if (!rows.length) return res.status(403).json({ error: "You're not in that family." });

  try {
    const out = await googleSync({ p_code: code, p_order: p.order, p_status: p.status, p_period_end: p.periodEnd, p_event_at: new Date().toISOString(), p_interval: productInterval(p.productId) });
    if (out === "in_use") return res.status(409).json({ error: "This Google Play subscription already pays for another family." });
    if (out !== "ok") return res.status(400).json({ error: "Couldn't find that family." });
  } catch (e) { return res.status(502).json({ error: "Couldn't save your purchase. Try Restore purchases in a minute." }); }
  if (p.status === "active") await capture("subscribed", user.id, { store: "google", platform: "android" });
  return res.status(200).json({ ok: true, active: p.status === "active" });
}

export default watch(handler);
