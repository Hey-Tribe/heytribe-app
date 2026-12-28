import { watch } from "../../../lib/api/_watch.js";
import { adminLog, adminServerHeaders, requireAdmin, sbUrl } from "../../../lib/api/_admin.js";

async function stripe(path, { method = "GET", params, idempotency } = {}) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return { ok: false, status: 503, json: { error: "Waiting on Stripe keys." } };
  const headers = { authorization: "Bearer " + key };
  if (idempotency) headers["idempotency-key"] = idempotency;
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

async function familyBilling(code) {
  const headers = adminServerHeaders();
  if (!headers) return { error: "Waiting on the database secret key.", status: 503 };
  const r = await fetch(`${sbUrl()}/rest/v1/subscriptions?tribe_code=eq.${encodeURIComponent(code)}&select=tribe_code,stripe_customer_id,stripe_subscription_id`, { headers });
  if (!r.ok) return { error: "Could not look up that family.", status: 502 };
  const rows = await r.json();
  const row = rows && rows[0];
  if (!row) return { error: "That family was not found.", status: 404 };
  const nameRes = await fetch(`${sbUrl()}/rest/v1/tribes?code=eq.${encodeURIComponent(code)}&select=name`, { headers });
  const names = nameRes.ok ? await nameRes.json() : [];
  return { row, name: names[0]?.name || code };
}

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  const auth = await requireAdmin(req, req.method === "GET" ? ["owner", "admin", "support", "readonly"] : ["owner", "admin"]);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });

  const key = process.env.STRIPE_SECRET_KEY || "";
  const mode = /^(sk|rk)_live_/.test(key) ? "live" : /^(sk|rk)_test_/.test(key) ? "test" : null;

  if (req.method === "GET") {
    const code = String(req.query.code || "");
    if (code) {
      const fam = await familyBilling(code);
      if (fam.error) return res.status(fam.status).json({ error: fam.error });
      if (!fam.row.stripe_customer_id) return res.status(200).json({ charges: [] });
      if (!key) return res.status(200).json({ charges: [], waiting: "Waiting on: Stripe keys (Vercel heytribe project)" });
      const r = await stripe("charges", { params: { customer: fam.row.stripe_customer_id, limit: "10" } });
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
  const code = String(req.body?.code || "").trim();
  if (!reason) return res.status(400).json({ error: "Give a reason for this billing change." });
  if (!code) return res.status(400).json({ error: "Pick a family first." });
  if (!key) return res.status(503).json({ error: "Waiting on: Stripe keys (Vercel heytribe project)", waiting: true });
  const fam = await familyBilling(code);
  if (fam.error) return res.status(fam.status).json({ error: fam.error });
  if (confirm !== fam.name) return res.status(400).json({ error: "Type the family name to confirm." });

  if (action === "refund") {
    const charge = String(req.body?.charge_id || "");
    if (!charge) return res.status(400).json({ error: "Pick a charge to refund." });
    if (!fam.row.stripe_customer_id) return res.status(400).json({ error: "This family has no Stripe customer." });
    const got = await stripe("charges/" + encodeURIComponent(charge));
    if (!got.ok) return res.status(got.status === 404 ? 404 : 502).json({ error: "That charge was not found." });
    if (got.json.customer !== fam.row.stripe_customer_id) return res.status(400).json({ error: "That charge does not belong to this family." });
    const r = await stripe("refunds", { method: "POST", params: { charge, reason: "requested_by_customer" }, idempotency: "refund-" + charge });
    if (!r.ok) return res.status(502).json({ error: r.json?.error?.message || "Stripe could not refund that charge." });
    await adminLog(auth.token, "billing.refund", "family", code, { reason, after: { charge, refund: r.json.id, amount: r.json.amount } });
    return res.status(200).json({ ok: true });
  }

  if (action === "cancel" || action === "cancel_now") {
    const sub = fam.row.stripe_subscription_id;
    if (!sub) return res.status(400).json({ error: "This family has no Stripe subscription to cancel." });
    const r = action === "cancel_now"
      ? await stripe("subscriptions/" + encodeURIComponent(sub), { method: "DELETE" })
      : await stripe("subscriptions/" + encodeURIComponent(sub), { method: "POST", params: { cancel_at_period_end: "true" } });
    if (!r.ok) return res.status(r.status === 404 ? 404 : 502).json({ error: r.json?.error?.message || "Stripe could not cancel that subscription." });
    await adminLog(auth.token, action === "cancel_now" ? "billing.cancel_now" : "billing.cancel", "family", code, { reason, after: { when: action === "cancel_now" ? "now" : "period_end" } });
    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: "Unknown billing action." });
}

export default watch(handler);
