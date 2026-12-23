import { capture } from "../../lib/api/_posthog.js";
import { watch } from "../../lib/api/_watch.js";
import { AppleVerifyBody, parseOr400 } from "../../lib/schemas.js";
// Premium bought in the iPhone app. After a purchase or "Restore purchases", the app posts the signed
// transaction from StoreKit here: POST { jws, code } with the signed-in user's token.
// Needs: BILLING_SYNC_SECRET, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Optional: APPLE_BUNDLE_ID, APPLE_PRODUCT_ID.
import { sbKey, sbUrl } from "../../lib/api/_sb.js";
import { verifyJws, txStatus, appleSync, BUNDLE_ID, isPremiumProduct, productInterval } from "../../lib/api/_apple.js";

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.BILLING_SYNC_SECRET) return res.status(503).json({ error: "Premium isn't set up yet." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(400).json({ error: "Sign in first." });
  const input = parseOr400(AppleVerifyBody, req.body, res); if (!input) return;
  const { jws, code } = input;
  if (code === "SAMPLE") return res.status(400).json({ error: "Sign in first." });

  let tx;
  try { tx = verifyJws(jws); } catch (e) { return res.status(400).json({ error: "We couldn't confirm that purchase with Apple." }); }
  if (tx.bundleId !== BUNDLE_ID() || !isPremiumProduct(tx.productId) || !tx.originalTransactionId) return res.status(400).json({ error: "That isn't a HeyTribe Premium purchase." });

  const SB = sbUrl(), KEY = sbKey();
  const auth = { apikey: KEY, authorization: "Bearer " + token };
  const ur = await fetch(SB + "/auth/v1/user", { headers: auth }).catch(() => null);
  if (!ur || !ur.ok) return res.status(401).json({ error: "Please sign in again." });
  const user = await ur.json();
  // the app sets appAccountToken to the HeyTribe login id, so a receipt can't be replayed by someone else
  if (tx.appAccountToken && String(tx.appAccountToken).toLowerCase() !== String(user.id).toLowerCase()) return res.status(403).json({ error: "This purchase belongs to a different HeyTribe login." });
  // the subscriptions row is only readable by members of that family, so this doubles as the membership check
  const sr = await fetch(`${SB}/rest/v1/subscriptions?tribe_code=eq.${code}&select=status`, { headers: auth }).catch(() => null);
  const rows = sr && sr.ok ? await sr.json() : [];
  if (!rows.length) return res.status(403).json({ error: "You're not in that family." });

  const status = txStatus(tx);
  try {
    const out = await appleSync({ p_code: code, p_otx: String(tx.originalTransactionId), p_status: status, p_period_end: tx.expiresDate ? new Date(tx.expiresDate).toISOString() : null, p_event_at: tx.signedDate ? new Date(tx.signedDate).toISOString() : null, p_interval: productInterval(tx.productId) });
    if (out === "in_use") return res.status(409).json({ error: "This Apple subscription already pays for another family." });
    if (out !== "ok") return res.status(400).json({ error: "Couldn't find that family." });
  } catch (e) { return res.status(502).json({ error: "Couldn't save your purchase. Try Restore purchases in a minute." }); }
  if (status === "active") await capture("subscribed", user.id, { store: "apple", platform: "ios" });
  return res.status(200).json({ ok: true, active: status === "active" });
}

export default watch(handler);
