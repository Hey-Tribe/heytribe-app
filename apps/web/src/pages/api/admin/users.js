import { watch } from "../../../lib/api/_watch.js";
import { adminLog, adminRpc, authAdmin, requireAdmin, sbKey, sbUrl } from "../../../lib/api/_admin.js";

const ACTIONS = {
  reset_password: ["owner", "admin", "support"],
  confirm_email: ["owner", "admin", "support"],
  block: ["owner", "admin"],
  unblock: ["owner", "admin"],
  request_deletion: ["owner", "admin"]
};

async function targetIsAdmin(email) {
  if (!email) return false;
  const headers = (await import("../../../lib/api/_admin.js")).adminServerHeaders();
  if (!headers) return false;
  const r = await fetch(`${sbUrl()}/rest/v1/admin_emails?email=eq.${encodeURIComponent(email.toLowerCase())}&select=email`, { headers });
  if (!r.ok) return null;
  const rows = await r.json();
  return Array.isArray(rows) && rows.length > 0;
}

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const action = String(req.body?.action || "");
  const userId = String(req.body?.user_id || "");
  const reason = String(req.body?.reason || "").trim();
  const roles = ACTIONS[action];
  if (!roles) return res.status(400).json({ error: "Unknown action." });
  if (!userId) return res.status(400).json({ error: "Pick a person first." });
  if (!reason) return res.status(400).json({ error: "Give a reason for this change." });
  const auth = await requireAdmin(req, roles);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });

  const got = await authAdmin("users/" + encodeURIComponent(userId));
  if (got.status === 503) return res.status(503).json({ error: "Waiting on: database secret key (Vercel heytribe project)", waiting: true });
  if (!got.ok || !got.json?.id) return res.status(404).json({ error: "That login was not found." });
  const user = got.json;
  const email = user.email;

  if (action === "reset_password") {
    if (!email) return res.status(400).json({ error: "This login has no email address." });
    const r = await fetch(`${sbUrl()}/auth/v1/recover`, {
      method: "POST",
      headers: { apikey: sbKey(), "content-type": "application/json" },
      body: JSON.stringify({ email })
    });
    if (!r.ok) return res.status(502).json({ error: "Could not send the reset email." });
    await adminLog(auth.token, "user.reset_password", "person", userId, { reason, after: { email } });
    return res.status(200).json({ ok: true, message: "Reset email sent if that address can receive mail." });
  }

  if (action === "confirm_email") {
    const r = await authAdmin("users/" + encodeURIComponent(userId), { method: "PUT", body: { email_confirm: true } });
    if (!r.ok) return res.status(502).json({ error: "Could not confirm that email." });
    await adminLog(auth.token, "user.confirm_email", "person", userId, { reason, after: { email } });
    return res.status(200).json({ ok: true, message: "Email confirmed." });
  }

  if (action === "block" || action === "unblock" || action === "request_deletion") {
    if (email && auth.me.email && email.toLowerCase() === String(auth.me.email).toLowerCase()) {
      return res.status(400).json({ error: "You cannot do that to your own login." });
    }
    const adminTarget = await targetIsAdmin(email);
    if (adminTarget === null) return res.status(503).json({ error: "Could not check whether that login is an admin." });
    if (adminTarget) return res.status(400).json({ error: "You cannot block or delete another admin." });
  }

  if (action === "block") {
    const r = await authAdmin("users/" + encodeURIComponent(userId), { method: "PUT", body: { ban_duration: "876000h" } });
    if (!r.ok) return res.status(502).json({ error: "Could not block that login." });
    await adminLog(auth.token, "user.block", "person", userId, { reason, after: { email } });
    return res.status(200).json({ ok: true, message: "Sign in is blocked." });
  }

  if (action === "unblock") {
    const r = await authAdmin("users/" + encodeURIComponent(userId), { method: "PUT", body: { ban_duration: "none" } });
    if (!r.ok) return res.status(502).json({ error: "Could not unblock that login." });
    await adminLog(auth.token, "user.unblock", "person", userId, { reason, after: { email } });
    return res.status(200).json({ ok: true, message: "Sign in is open again." });
  }

  if (action === "request_deletion") {
    const confirm = String(req.body?.confirm || "");
    if (confirm !== (email || userId)) return res.status(400).json({ error: "Type the email address to confirm deletion." });
    const started = await adminRpc(auth.token, "admin_request_account_deletion", { p_user: userId });
    if (!started.ok) return res.status(400).json({ error: started.json?.message || started.text || "Could not start deletion." });
    const banned = await authAdmin("users/" + encodeURIComponent(userId), { method: "PUT", body: { ban_duration: "876000h" } });
    if (!banned.ok) return res.status(502).json({ error: "The deletion request was saved, but sign in could not be blocked." });
    await adminLog(auth.token, "user.request_deletion", "person", userId, { reason, after: { email, request: started.json } });
    return res.status(200).json({ ok: true, message: "Deletion request saved. It is waiting under Support, deletion requests." });
  }

  return res.status(400).json({ error: "Unknown action." });
}

export default watch(handler);
