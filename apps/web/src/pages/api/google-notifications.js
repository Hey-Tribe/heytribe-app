import { capture } from "../../lib/api/_posthog.js";
import { watch } from "../../lib/api/_watch.js";
import { PubSubPush } from "../../lib/schemas.js";
// Google Play real-time developer notifications (renewals, cancellations, holds), delivered by a Pub/Sub push
// subscription to https://app.heytribe.app/api/google-notifications?key=<GOOGLE_RTDN_SECRET>.
// Each one is re-checked with Google before anything is saved, so a forged message can't change a plan.
import crypto from "node:crypto";
import { googleReady, verifyPurchase, googleSync, productInterval } from "../../lib/api/_google.js";

const same = (a, b) => { const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || "")); return x.length === y.length && crypto.timingSafeEqual(x, y); };

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.GOOGLE_RTDN_SECRET || !same(req.query.key, process.env.GOOGLE_RTDN_SECRET)) return res.status(401).json({ error: "no" });
  if (!googleReady()) return res.status(503).json({ error: "not set up" });
  const b = PubSubPush.safeParse(req.body);
  if (!b.success) return res.status(200).json({ ignored: "bad message" }); // 200 so Pub/Sub doesn't retry junk
  let msg; try { msg = JSON.parse(Buffer.from(b.data.message.data, "base64").toString("utf8")); } catch (e) { return res.status(200).json({ ignored: "bad data" }); }
  const n = msg && msg.subscriptionNotification;
  if (!n || !n.purchaseToken) return res.status(200).json({ ignored: msg && msg.testNotification ? "test" : "not a subscription" });
  let p;
  try { p = await verifyPurchase(n.purchaseToken); } catch (e) { return res.status(502).json({ error: "lookup failed" }); } // Pub/Sub retries
  if (!p.order) return res.status(200).json({ ignored: "no order" });
  const eventAt = msg && msg.eventTimeMillis ? new Date(Number(msg.eventTimeMillis)).toISOString() : new Date().toISOString();
  const out = await googleSync({ p_code: null, p_order: p.order, p_status: p.status, p_period_end: p.periodEnd, p_event_at: eventAt, p_interval: productInterval(p.productId) });
  // 3 = SUBSCRIPTION_CANCELED, 12 = SUBSCRIPTION_REVOKED, 13 = SUBSCRIPTION_EXPIRED
  if ([3, 12, 13].includes(Number(n.notificationType)) && p.accountId) await capture("subscription_canceled", String(p.accountId).toLowerCase(), { store: "google", platform: "android", reason: n.notificationType });
  return res.status(200).json({ ok: true, result: out });
}

export default watch(handler);
