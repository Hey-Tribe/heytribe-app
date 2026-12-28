import { watch } from "../../../lib/api/_watch.js";
import { adminLog, adminRpc, authAdmin, requireAdmin } from "../../../lib/api/_admin.js";

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const auth = await requireAdmin(req, ["owner", "admin"]);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const id = Number(req.body?.id);
  const reason = String(req.body?.reason || "").trim();
  if (!id) return res.status(400).json({ error: "Pick a deletion request first." });
  if (!reason) return res.status(400).json({ error: "Give a reason for keeping this account." });
  const canceled = await adminRpc(auth.token, "admin_cancel_deletion", { p_id: id, p_reason: reason });
  if (!canceled.ok) return res.status(400).json({ error: canceled.json?.message || canceled.text || "Could not keep this account." });
  const info = canceled.json || {};
  if (info.admin_started && info.user_id) {
    const opened = await authAdmin("users/" + encodeURIComponent(info.user_id), { method: "PUT", body: { ban_duration: "none" } });
    if (!opened.ok) return res.status(502).json({ error: "The deletion was kept, but sign in could not be opened again." });
  }
  await adminLog(auth.token, "deletion.cancel", "deletion_request", String(id), { reason, after: { admin_started: !!info.admin_started } });
  return res.status(200).json({ ok: true, message: "Deletion canceled." });
}

export default watch(handler);
