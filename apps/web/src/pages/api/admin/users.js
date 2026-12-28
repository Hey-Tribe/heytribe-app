import { watch } from "../../../lib/api/_watch.js";
import { adminLog, authAdmin, requireAdmin } from "../../../lib/api/_admin.js";
import { sbUrl } from "../../../lib/api/_sb.js";

const ACTIONS = {
  reset_password: ["owner", "admin", "support"],
  confirm_email: ["owner", "admin", "support"],
  block: ["owner", "admin", "support"],
  unblock: ["owner", "admin", "support"],
  request_deletion: ["owner", "admin"]
};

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
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "", "content-type": "application/json" },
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
    const r = await authAdmin("users/" + encodeURIComponent(userId), { method: "PUT", body: { ban_duration: "876000h" } });
    if (!r.ok) return res.status(502).json({ error: "Could not start deletion." });
    await adminLog(auth.token, "user.request_deletion", "person", userId, { reason, after: { email } });
    return res.status(200).json({ ok: true, message: "Sign in is blocked. Finish erasure from Support, deletion requests, after the 30 day hold or with Erase now." });
  }

  return res.status(400).json({ error: "Unknown action." });
}

export default watch(handler);
