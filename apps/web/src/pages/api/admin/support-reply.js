import { watch } from "../../../lib/api/_watch.js";
import { adminLog, adminServerHeaders, requireAdmin, sbUrl } from "../../../lib/api/_admin.js";
import { send, T } from "../../../lib/api/_email.js";

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const auth = await requireAdmin(req, ["owner", "admin", "support"]);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const ticketId = String(req.body?.ticket_id || "");
  const body = String(req.body?.body || "").trim();
  if (!ticketId || !body) return res.status(400).json({ error: "Write a reply first." });
  const headers = adminServerHeaders();
  if (!headers) return res.status(503).json({ error: "Waiting on the database secret key.", waiting: true });
  const tr = await fetch(`${sbUrl()}/rest/v1/tickets?id=eq.${encodeURIComponent(ticketId)}&select=id,number,email,name,subject,source,user_id`, { headers });
  const tickets = tr.ok ? await tr.json() : [];
  const ticket = tickets[0];
  if (!ticket) return res.status(404).json({ error: "That request was not found." });
  if (ticket.source === "app" || ticket.user_id) return res.status(200).json({ ok: true, emailed: false });
  if (!ticket.email) return res.status(400).json({ error: "This request has no email address." });
  if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: "Waiting on email (Resend).", waiting: true });
  const mail = T.supportReply({ number: ticket.number, name: ticket.name, subject: ticket.subject, body, source: ticket.source || "website" });
  try {
    await send({ to: ticket.email, subject: mail.subject, html: mail.html, text: mail.text, replyTo: "hello@heytribe.app" });
  } catch (e) {
    return res.status(502).json({ error: "The reply was saved, but the email could not be sent." });
  }
  const mr = await fetch(`${sbUrl()}/rest/v1/ticket_messages?ticket_id=eq.${encodeURIComponent(ticketId)}&author=eq.team&internal=eq.false&select=id&order=created_at.desc&limit=1`, { headers });
  const msgs = mr.ok ? await mr.json() : [];
  if (msgs[0]?.id) {
    await fetch(`${sbUrl()}/rest/v1/email_log`, {
      method: "POST",
      headers: { ...headers, "content-type": "application/json", prefer: "resolution=ignore-duplicates" },
      body: JSON.stringify({ key: "tm:" + msgs[0].id })
    });
  }
  await adminLog(auth.token, "support.email_reply", "ticket", ticketId, { after: { number: ticket.number } });
  return res.status(200).json({ ok: true, emailed: true });
}

export default watch(handler);
