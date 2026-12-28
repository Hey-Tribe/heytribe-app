// Local-only seed for admin screenshots. Refuses any non-local database.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const secret = process.env.SUPABASE_SECRET_KEY || "";
if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url)) {
  console.error("This seed only runs against local Supabase.");
  process.exit(1);
}
if (!secret.startsWith("sb_secret_")) {
  console.error("Set SUPABASE_SECRET_KEY to the local secret key.");
  process.exit(1);
}

const headers = { apikey: secret, authorization: "Bearer " + secret, "content-type": "application/json" };
async function auth(path, body) {
  const r = await fetch(url + "/auth/v1/admin/" + path, { method: "POST", headers, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok && !/already/i.test(j.msg || j.message || "")) throw new Error(j.msg || j.message || "auth failed");
  return j;
}
async function rest(path, { method = "POST", body, prefer } = {}) {
  const r = await fetch(url + "/rest/v1/" + path, { method, headers: { ...headers, prefer: prefer || "return=representation" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(path + " " + r.status + " " + (await r.text()).slice(0, 200));
  return r.status === 204 ? null : r.json();
}

const admin = await auth("users", { email: "owner@heytribe.local", password: "local-admin-pass", email_confirm: true });
const parent = await auth("users", { email: "maya@heytribe.local", password: "local-family-pass", email_confirm: true });
const other = await auth("users", { email: "jonah@heytribe.local", password: "local-family-pass", email_confirm: true });

await rest("admin_emails", { body: { email: "owner@heytribe.local", role: "owner", user_id: admin.id }, prefer: "resolution=merge-duplicates,return=representation" });

const tribes = [
  { code: "RIVERA", name: "The Rivera Family", created_by: parent.id },
  { code: "CHEN", name: "The Chen Family", created_by: other.id }
];
for (const t of tribes) {
  await rest("tribes", { body: t, prefer: "resolution=merge-duplicates,return=representation" }).catch(() => {});
}
await rest("memberships", { body: [
  { tribe_code: "RIVERA", user_id: parent.id, role: "parent", status: "active" },
  { tribe_code: "CHEN", user_id: other.id, role: "parent", status: "active" }
], prefer: "resolution=merge-duplicates,return=representation" }).catch(() => {});
await rest("subscriptions", { method: "PATCH", body: { status: "trialing", trial_ends_at: new Date(Date.now() + 5 * 864e5).toISOString() } }).catch(() => {});
await fetch(url + "/rest/v1/subscriptions?tribe_code=eq.RIVERA", { method: "PATCH", headers, body: JSON.stringify({ status: "trialing", trial_ends_at: new Date(Date.now() + 2 * 864e5).toISOString() }) });
await fetch(url + "/rest/v1/subscriptions?tribe_code=eq.CHEN", { method: "PATCH", headers, body: JSON.stringify({ status: "active", current_period_end: new Date(Date.now() + 20 * 864e5).toISOString() }) });

await rest("tickets", { body: { source: "app", user_id: parent.id, email: "maya@heytribe.local", name: "Maya", tribe_code: "RIVERA", subject: "Reminders did not arrive", category: "bug", status: "open", preview: "The evening reminder never came." } }).catch(async () => {
  await rest("rpc/admin_ticket_new", { body: { p_email: "maya@heytribe.local", p_subject: "Reminders did not arrive", p_body: "The evening reminder never came.", p_category: "bug" } }).catch(() => {});
});
await rest("announcements", { body: { title: "Phone reminders are coming", body: "We are finishing reminder delivery for the phone apps.", active: true } }).catch(() => {});
await rest("email_log", { body: [{ key: "tw:RIVERA" }, { key: "tr:RIVERA:2026-12-30" }] }).catch(() => {});
await rest("push_log", { body: [{ key: "1|ev|plan|2026-12-28" }] }).catch(() => {});
await rest("page_views", { body: [
  { path: "/", src: "direct", vid: "localview1", device: "desktop" },
  { path: "/pricing.html", src: "instagram", vid: "localview2", device: "mobile" }
] }).catch(() => {});

console.log("Local admin seed ready for owner@heytribe.local");
