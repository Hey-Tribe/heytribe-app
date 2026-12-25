import crypto from "node:crypto";
import { capture } from "./_posthog.js";
import { sbServerHeaders as sbHeaders, sbUrl } from "./_sb.js";

const same = (a, b) => {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
};

export function verifyRevenueCatAuth(authHeader, secret) {
  if (!secret || !authHeader) return false;
  const raw = String(authHeader).trim();
  const token = raw.toLowerCase().startsWith("bearer ") ? raw.slice(7).trim() : raw;
  return same(token, secret);
}

export function revenueCatInterval(productId) {
  const s = String(productId || "").toLowerCase();
  if (!s) return null;
  if (s.includes("year") || s.includes("annual")) return "year";
  if (s.includes("month")) return "month";
  return null;
}

export function mapRevenueCatStatus(eventType) {
  switch (String(eventType || "").toUpperCase()) {
    case "INITIAL_PURCHASE":
    case "RENEWAL":
    case "UNCANCELLATION":
    case "PRODUCT_CHANGE":
    case "NON_RENEWING_PURCHASE":
    case "CANCELLATION":
      return "active";
    case "BILLING_ISSUE":
      return "past_due";
    case "EXPIRATION":
    case "REFUND":
      return "canceled";
    default:
      return null;
  }
}

export function extractTribeCode(ev) {
  const attrs = ev && ev.subscriber_attributes;
  const fromAttr = attrs && attrs.tribe_code && attrs.tribe_code.value;
  if (fromAttr) return String(fromAttr).trim().toUpperCase();
  const uid = String((ev && ev.app_user_id) || "").trim();
  if (uid.startsWith("tribe:")) return uid.slice(6).trim().toUpperCase();
  return null;
}

function storeName(store) {
  const s = String(store || "").toUpperCase();
  if (s === "APP_STORE" || s === "MAC_APP_STORE") return "apple";
  if (s === "PLAY_STORE") return "google";
  if (s === "STRIPE") return "stripe";
  return "revenuecat";
}

async function syncSubscription({ code, status, customer, subscription, periodEndIso, eventAtIso, interval }) {
  const r = await fetch(`${sbUrl()}/rest/v1/rpc/billing_sync`, {
    method: "POST",
    headers: { ...sbHeaders(), "content-type": "application/json" },
    body: JSON.stringify({
      p_secret: process.env.BILLING_SYNC_SECRET,
      p_code: code,
      p_status: status,
      p_customer: customer || null,
      p_subscription: subscription || null,
      p_period_end: periodEndIso || null,
      p_event_at: eventAtIso || null,
      p_interval: interval || null,
    }),
  });
  if (!r.ok) throw new Error("billing_sync failed " + r.status);
}

export async function handleRevenueCatWebhook(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const secret = process.env.REVENUECAT_WEBHOOK_SECRET;
  if (!secret || !process.env.BILLING_SYNC_SECRET) return res.status(501).json({ error: "RevenueCat webhook not set up" });
  if (!verifyRevenueCatAuth(req.headers && req.headers.authorization, secret)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const ev = req.body && req.body.event;
  if (!ev || typeof ev !== "object" || !ev.type) {
    return res.status(400).json({ error: "Missing event payload" });
  }

  const type = String(ev.type).toUpperCase();
  if (type === "TEST") return res.status(200).json({ ok: true, ignored: "test" });

  const status = mapRevenueCatStatus(type);
  if (!status) return res.status(200).json({ ok: true, ignored: type.toLowerCase() });

  const code = extractTribeCode(ev);
  if (!code) return res.status(200).json({ ok: true, ignored: "no_tribe_code" });

  const periodEndIso = ev.expiration_at_ms ? new Date(Number(ev.expiration_at_ms)).toISOString() : null;
  const eventAtIso = ev.event_timestamp_ms ? new Date(Number(ev.event_timestamp_ms)).toISOString() : new Date().toISOString();
  const interval = revenueCatInterval(ev.product_id);
  const customer = ev.app_user_id ? String(ev.app_user_id) : null;
  const subscription = ev.original_transaction_id ? String(ev.original_transaction_id) : (ev.transaction_id ? String(ev.transaction_id) : null);

  try {
    await syncSubscription({ code, status, customer, subscription, periodEndIso, eventAtIso, interval });
    const store = storeName(ev.store);
    const userId = ev.subscriber_attributes && ev.subscriber_attributes.user_id && ev.subscriber_attributes.user_id.value;
    if (type === "INITIAL_PURCHASE") {
      await capture("subscribed", userId || null, { store });
    } else if (type === "EXPIRATION" || type === "REFUND") {
      await capture("subscription_canceled", userId || null, { store });
    }
  } catch {
    return res.status(500).json({ error: "Try again" });
  }

  return res.status(200).json({ ok: true, status, code });
}
