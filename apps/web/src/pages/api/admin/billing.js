import { watch } from "../../../lib/api/_watch.js";
import { adminLog, requireAdmin } from "../../../lib/api/_admin.js";

async function stripe(path, { method = "GET", params } = {}) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return { ok: false, status: 503, json: { error: "Waiting on Stripe keys." } };
  const headers = { authorization: "Bearer " + key };
  let url = "https://api.stripe.com/v1/" + path;
  let body;
  if (method === "GET" && params) url += "?" + new URLSearchParams(params);
  if (method !== "GET" && params) {
    headers["content-type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(params);
  }
  const r = await fetch(url, { method, headers, body });
  const json = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, json };
}

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  const auth = await requireAdmin(req, req.method === "GET" ? ["owner", "admin", "support", "readonly"] : ["owner", "admin"]);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });

  const key = process.env.STRIPE_SECRET_KEY || "";
  const mode = /^(sk|rk)_live_/.test(key) ? "live" : /^(sk|rk)_test_/.test(key) ? "test" : null;

  if (req.method === "GET") {
    const customer = String(req.query.customer_id || "");
    if (customer) {
      if (!key) return res.status(200).json({ charges: [], waiting: "Waiting on: Stripe keys (Vercel heytribe project)" });
      const r = await stripe("charges", { params: { customer, limit: "10" } });
      if (!r.ok) return res.status(502).json({ error: "Could not load charges." });
      return res.status(200).json({
        charges: (r.json.data || []).map(c => ({ id: c.id, amount: c.amount, currency: c.currency, paid: c.paid, refunded: c.refunded, created: c.created, status: c.status }))
      });
    }
    if (!key) {
      return res.status(200).json({
        waiting: "Waiting on: Stripe keys (Vercel heytribe project)",
        mode: null,
        coupons: [],
        prices: []
      });
    }
    const [coupons, prices] = await Promise.all([
      stripe("coupons", { params: { limit: "20" } }),
      stripe("prices", { params: { limit: "10", active: "true" } })
    ]);
    return res.status(200).json({
      mode,
      coupons: (coupons.json.data || []).map(c => ({ id: c.id, name: c.name || c.id, percent_off: c.percent_off, amount_off: c.amount_off, valid: c.valid })),
      prices: (prices.json.data || []).map(p => ({ id: p.id, nickname: p.nickname, unit_amount: p.unit_amount, interval: p.recurring?.interval, currency: p.currency }))
    });
  }

  if (req.method !== "POST") return res.status(405).json({ error: "GET or POST only" });
  const action = String(req.body?.action || "");
  const reason = String(req.body?.reason || "").trim();
  const confirm = String(req.body?.confirm || "").trim();
  if (!reason) return res.status(400).json({ error: "Give a reason for this billing change." });
  if (!key) return res.status(503).json({ error: "Waiting on: Stripe keys (Vercel heytribe project)", waiting: true });

  if (action === "refund") {
    const charge = String(req.body?.charge_id || "");
    if (!charge) return res.status(400).json({ error: "Pick a charge to refund." });
    if (confirm !== charge) return res.status(400).json({ error: "Type the charge id to confirm the refund." });
    const r = await stripe("refunds", { method: "POST", params: { charge, reason: "requested_by_customer" } });
    if (!r.ok) return res.status(502).json({ error: r.json?.error?.message || "Stripe could not refund that charge." });
    await adminLog(auth.token, "billing.refund", "charge", charge, { reason, after: { refund: r.json.id, amount: r.json.amount } });
    return res.status(200).json({ ok: true, refund: r.json.id });
  }

  if (action === "cancel") {
    const sub = String(req.body?.subscription_id || "");
    const code = String(req.body?.code || "");
    if (!sub) return res.status(400).json({ error: "This family has no Stripe subscription to cancel." });
    if (confirm !== (code || sub)) return res.status(400).json({ error: "Type the family code to confirm cancellation." });
    const r = await stripe("subscriptions/" + encodeURIComponent(sub), { method: "DELETE" });
    if (!r.ok && r.status !== 404) return res.status(502).json({ error: r.json?.error?.message || "Stripe could not cancel that subscription." });
    await adminLog(auth.token, "billing.cancel", "family", code || sub, { reason, after: { subscription: sub } });
    return res.status(200).json({ ok: true });
  }

  if (action === "charges") {
    const customer = String(req.body?.customer_id || "");
    if (!customer) return res.status(400).json({ error: "This family has no Stripe customer." });
    const r = await stripe("charges", { params: { customer, limit: "10" } });
    if (!r.ok) return res.status(502).json({ error: "Could not load charges." });
    return res.status(200).json({
      charges: (r.json.data || []).map(c => ({ id: c.id, amount: c.amount, currency: c.currency, paid: c.paid, refunded: c.refunded, created: c.created, status: c.status }))
    });
  }

  return res.status(400).json({ error: "Unknown billing action." });
}

export default watch(handler);
