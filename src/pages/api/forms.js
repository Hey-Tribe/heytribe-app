import { watch } from "../../lib/api/_watch.js";
import { FormBody } from "../../lib/schemas.js";
// Marketing site forms (waitlist and contact). Saves into the Supabase table site_submissions.
import { sbHeaders, sbUrl } from "../../lib/api/_sb.js";
const clip = (v, n) => (v == null ? null : String(v).trim().slice(0, n) || null);

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if ((req.body || {})["bot-field"]) return res.status(200).json({ ok: true }); // honeypot: quietly ignore bots
  const b = FormBody.safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "Check your email" });
  const { email, name, phone, topic, message } = b.data;
  const row = { kind: b.data["form-name"], email, name, phone, topic, message };
  const r = await fetch(`${sbUrl()}/rest/v1/site_submissions`, {
    method: "POST",
    headers: { ...sbHeaders(), "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify(row)
  }).catch(() => null);
  if (!r || !r.ok) return res.status(502).json({ error: "Couldn't save" });
  return res.status(200).json({ ok: true });
}

export default watch(handler);
