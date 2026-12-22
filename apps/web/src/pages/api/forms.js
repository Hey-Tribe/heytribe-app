import { watch } from "../../lib/api/_watch.js";
import { FormBody } from "../../lib/schemas.js";
// Marketing site forms (waitlist and contact). Saves into the Supabase table site_submissions.
// With JavaScript, site.js posts JSON here and shows the result inline. Without JavaScript, the browser posts the
// form here directly (action="/api/forms"), so those submissions are answered with a redirect to the thanks page
// (or back to the form's page with ?form=... when something is wrong) instead of JSON.
import { sbHeaders, sbUrl } from "../../lib/api/_sb.js";
const clip = (v, n) => (v == null ? null : String(v).trim().slice(0, n) || null);

// A native form post sends urlencoded (or multipart) data and asks for an HTML page back.
const isNativePost = req => {
  const type = String(req.headers["content-type"] || "").toLowerCase();
  return type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data");
};

// Where to send a visitor without JavaScript when the form could not be saved: the page they came from, if it is
// one of ours, otherwise the contact page. "sent" is never used here.
function backTo(req, state) {
  let path = "/contact.html";
  try {
    const ref = new URL(String(req.headers.referer || ""));
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").toLowerCase();
    if (ref.host.toLowerCase() === host && /^\/(es\/)?[a-z0-9-]*(\.html|\/)?$/.test(ref.pathname)) path = ref.pathname;
  } catch {}
  return path + "?form=" + state + "#main-content";
}

async function handler(req, res) {
  const native = isNativePost(req);
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if ((req.body || {})["bot-field"]) return native ? res.redirect(303, "/thanks.html") : res.status(200).json({ ok: true }); // honeypot: quietly ignore bots
  const b = FormBody.safeParse(req.body);
  if (!b.success) return native ? res.redirect(303, backTo(req, "invalid")) : res.status(400).json({ error: "Check your email" });
  const { email, name, phone, topic, message } = b.data;
  const row = { kind: b.data["form-name"], email, name, phone, topic, message };
  const r = await fetch(`${sbUrl()}/rest/v1/site_submissions`, {
    method: "POST",
    headers: { ...sbHeaders(), "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify(row)
  }).catch(() => null);
  if (!r || !r.ok) return native ? res.redirect(303, backTo(req, "error")) : res.status(502).json({ error: "Couldn't save" });
  return native ? res.redirect(303, "/thanks.html") : res.status(200).json({ ok: true });
}

export default watch(handler);
