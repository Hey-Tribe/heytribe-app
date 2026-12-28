// Server-side admin checks for /api/admin routes. The browser never sees secret keys.
import * as Sentry from "@sentry/nextjs";
import { sbHeaders, sbKey, sbSecretKey, sbUrl } from "./_sb.js";

export function adminSecretKey() {
  const secret = sbSecretKey();
  if (secret) return secret;
  const legacy = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return legacy || null;
}

export function adminServerHeaders(extra = {}) {
  const key = adminSecretKey();
  if (!key) return null;
  if (key.startsWith("sb_secret_")) return { apikey: key, ...extra };
  return { apikey: key, authorization: "Bearer " + key, ...extra };
}

export async function requireAdmin(req, roles) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return { error: "Sign in first.", status: 401 };
  const who = await fetch(`${sbUrl()}/rest/v1/rpc/admin_whoami`, {
    method: "POST",
    headers: { ...sbHeaders(), authorization: "Bearer " + token, "content-type": "application/json" },
    body: "{}"
  });
  if (!who.ok) return { error: "Could not check admin access.", status: 403 };
  const me = await who.json();
  if (!me || !me.admin) return { error: "Admin access only.", status: 403 };
  if (roles && !roles.includes(me.role)) return { error: "Your role cannot do that.", status: 403 };
  return { token, me };
}

export async function adminLog(token, action, targetType, targetId, extra = {}) {
  try {
    const r = await fetch(`${sbUrl()}/rest/v1/rpc/admin_log`, {
      method: "POST",
      headers: { ...sbHeaders(), authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({
        p_action: action,
        p_target_type: targetType,
        p_target_id: targetId,
        p_reason: extra.reason || null,
        p_before: extra.before || null,
        p_after: extra.after || null
      })
    });
    if (!r.ok) throw new Error("admin_log " + r.status + " " + (await r.text()).slice(0, 200));
  } catch (err) {
    if (Sentry.getClient()) Sentry.captureException(err);
    else console.error("[admin_log]", err && err.message ? err.message : err);
  }
}

export async function authAdmin(path, { method = "GET", body } = {}) {
  const headers = adminServerHeaders({ "content-type": "application/json" });
  if (!headers) return { ok: false, status: 503, json: { error: "Waiting on the database secret key." } };
  const r = await fetch(`${sbUrl()}/auth/v1/admin/${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, json };
}

export async function adminRpc(token, name, body) {
  const r = await fetch(`${sbUrl()}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { ...sbHeaders(), authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify(body || {})
  });
  const text = await r.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) { json = text; }
  return { ok: r.ok, status: r.status, json, text };
}

export { sbKey, sbUrl };
