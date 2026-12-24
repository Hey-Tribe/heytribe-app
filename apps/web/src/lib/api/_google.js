// Google Play subscriptions for the Android app. The server confirms each purchase with the Google Play
// Developer API (purchases.subscriptionsv2) using a service account, then records it with google_sync.
// Needs GOOGLE_PLAY_SERVICE_ACCOUNT (the service account's JSON key, with access to the app in Play Console)
// and BILLING_SYNC_SECRET. Optional: GOOGLE_PLAY_PACKAGE (default app.heytribe.android).
import crypto from "node:crypto";
import { sbUrl, sbServerHeaders as sbHeaders } from "./_sb.js";
import { ANDROID_PACKAGE } from "@heytribe/shared/constants";

export const PACKAGE = () => process.env.GOOGLE_PLAY_PACKAGE || ANDROID_PACKAGE;
export const googleReady = () => !!(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT && process.env.BILLING_SYNC_SECRET);
export const isPremiumProduct = id => /premium/i.test(String(id || ""));
export function productInterval(id) {
  if (!id) return null;
  return /year|annual/i.test(String(id)) ? "year" : "month";
}

const b64u = b => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
let cached = { token: null, exp: 0 };
// OAuth access token for the service account (JWT bearer grant), reused until a minute before it expires.
async function accessToken(now = Date.now()) {
  if (cached.token && cached.exp - 60000 > now) return cached.token;
  const sa = JSON.parse(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT);
  const iat = Math.floor(now / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat, exp: iat + 3600 }));
  const sig = b64u(crypto.createSign("RSA-SHA256").update(`${head}.${body}`).sign(sa.private_key));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${body}.${sig}` }), signal: AbortSignal.timeout(10000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error("google auth failed");
  cached = { token: j.access_token, exp: now + (j.expires_in || 3600) * 1000 };
  return cached.token;
}

// Our status from Google's subscription state.
export function playStatus(sub, now = Date.now()) {
  const st = sub && sub.subscriptionState;
  const line = (sub && sub.lineItems && sub.lineItems[0]) || {};
  const end = line.expiryTime ? Date.parse(line.expiryTime) : null;
  if (st === "SUBSCRIPTION_STATE_ACTIVE" || st === "SUBSCRIPTION_STATE_IN_GRACE_PERIOD") return "active";
  if (st === "SUBSCRIPTION_STATE_CANCELED") return end && end > now ? "active" : "canceled"; // paid until the end of the period
  if (st === "SUBSCRIPTION_STATE_ON_HOLD" || st === "SUBSCRIPTION_STATE_PAUSED") return "past_due";
  return "canceled";
}
// The stable order id: renewals add "..0", "..1" to the first order id.
export const baseOrder = id => String(id || "").replace(/\.\.\d+$/, "");

// Looks up a purchase token. Returns { order, status, periodEnd, accountId, productId }.
export async function verifyPurchase(purchaseToken) {
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(PACKAGE())}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;
  const r = await fetch(url, { headers: { authorization: "Bearer " + (await accessToken()) }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("google lookup failed " + r.status);
  const sub = await r.json();
  const line = (sub.lineItems && sub.lineItems[0]) || {};
  return {
    order: baseOrder(sub.latestOrderId),
    status: playStatus(sub),
    periodEnd: line.expiryTime || null,
    accountId: sub.externalAccountIdentifiers && sub.externalAccountIdentifiers.obfuscatedExternalAccountId,
    productId: line.productId,
    acknowledged: sub.acknowledgementState === "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED"
  };
}

export async function googleSync(body) {
  const r = await fetch(`${sbUrl()}/rest/v1/rpc/google_sync`, {
    method: "POST", headers: { ...sbHeaders(), "content-type": "application/json" },
    body: JSON.stringify({ p_secret: process.env.BILLING_SYNC_SECRET, ...body }), signal: AbortSignal.timeout(10000)
  });
  if (!r.ok) throw new Error("google_sync " + r.status);
  return r.json();
}
