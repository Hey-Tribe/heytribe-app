export const PRICE_MONTH = 4.99;
export const PRICE_YEAR = 39.99;

export const fmtD = d => {
  if (!d) return "Not yet";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "Not yet";
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
};

export const fmtDT = d => {
  if (!d) return "Not yet";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "Not yet";
  return dt.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET";
};

export const ago = d => {
  if (!d) return "Never";
  const s = (Date.now() - new Date(d)) / 1000;
  if (!Number.isFinite(s)) return "Never";
  if (s < 3600) return Math.max(1, Math.round(s / 60)) + "m ago";
  if (s < 86400) return Math.round(s / 3600) + "h ago";
  if (s < 86400 * 30) return Math.round(s / 86400) + "d ago";
  return fmtD(d);
};

export const money = n => {
  const v = Number(n);
  if (!Number.isFinite(v)) return "$0.00";
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const STATUS_LABEL = {
  trialing: "Trial", active: "Paying", past_due: "Past due", canceled: "Canceled",
  comped: "Comped", free: "Free", none: "No plan", expired: "Trial ended",
  open: "Needs reply", waiting: "Waiting", resolved: "Resolved",
  new: "New", replied: "Replied", done: "Done"
};

export function planOf(t) {
  if (!t || !t.status) return "none";
  if (t.status === "trialing" && t.trial_ends_at && new Date(t.trial_ends_at) < new Date()) return "expired";
  return t.status;
}

export function isTestEmail(email) {
  const e = String(email || "").toLowerCase();
  return e.endsWith("@example.com") || e.endsWith(".example") || e.includes("+test@") || e.startsWith("test@");
}

export const NAV = [
  { group: "Home", items: [["overview", "Overview", "home"]] },
  { group: "Hey Tribe", items: [["families", "Families", "users"], ["people", "People", "user"], ["sharing", "Sharing", "share"], ["announcements", "Announcements", "megaphone"]] },
  { group: "Money", items: [["billing", "Billing & revenue", "card"]] },
  { group: "Help", items: [["support", "Support", "inbox"], ["communications", "Communications", "mail"]] },
  { group: "Insights", items: [["analytics", "Analytics", "chart"]] },
  { group: "Platform", items: [["health", "System health & jobs", "pulse"], ["settings", "Settings", "gear"], ["audit", "Audit log", "list"], ["roadmap", "Roadmap", "map"]] }
];

export const ALL_VIEWS = NAV.flatMap(g => g.items.map(i => i[0]));

export const HASH_ALIAS = {
  traffic: "analytics",
  marketing: "analytics",
  errors: "health",
  team: "settings",
  inbox: "support"
};

export function resolveView(hash) {
  const raw = String(hash || "").replace(/^#/, "").split("?")[0];
  const mapped = HASH_ALIAS[raw] || raw;
  return ALL_VIEWS.includes(mapped) ? mapped : "overview";
}

export function pageTitle(view) {
  for (const g of NAV) for (const [id, label] of g.items) if (id === view) return label;
  return "Overview";
}

export function needsCount(stats) {
  return (stats?.tickets_open || 0) + (stats?.errors_24h || 0) + (stats?.past_due || 0);
}

export const ROLE_LABEL = { owner: "Owner", admin: "Admin", support: "Support", marketing: "Marketing", readonly: "Read only" };
export const INTERVAL_LABEL = { month: "Monthly", year: "Yearly" };
export const SOURCE_LABEL = { stripe: "Stripe", apple: "App Store", google: "Google Play", admin: "Set by the team" };
export const KEY_LABEL = {
  email: "Email (Resend)", web_push: "Web push", apple_push: "Apple push", android_push: "Android push",
  stripe: "Stripe", stripe_yearly: "Yearly Stripe price", stripe_webhook: "Stripe webhook",
  billing_sync: "Billing sync", cron: "Scheduled jobs", apple_signin: "Sign in with Apple",
  google_play: "Google Play", revenuecat: "RevenueCat", secret_key: "Database secret key",
  backup_db: "Backup database URL", backup_pass: "Backup passphrase"
};
export const TEMPLATE_LABEL = {
  welcome: "Welcome a new family", joinRequest: "Someone asked to join", approved: "Join request approved",
  trialEnding: "Trial ending soon", premiumStarted: "Premium started", paymentProblem: "Payment problem",
  premiumCanceled: "Premium ended", deletion: "Deletion received", supportReceipt: "Support receipt",
  supportReply: "Support reply", teamAlert: "New support request for the team",
  confirm: "Confirm email", magic: "Login link", reset: "Reset password", invite: "Invite", change: "Change email"
};
export const AREA_LABEL = { site: "Website", app: "App", admin: "Admin" };
export const JOB_LABEL = { reminders: "Reminders", "daily-metrics": "Daily metrics" };

const EMAIL_KIND = {
  tm: "Support reply", tk: "New support request", tr: "Trial ending", tw: "Welcome",
  jr: "Join request", ja: "Join approved", pa: "Premium started", pd: "Payment problem",
  pc: "Premium ended", dr: "Deletion received"
};
const PUSH_KIND = { ev: "Plan reminder", med: "Medicine reminder", bill: "Bill reminder", slip: "School form reminder", cd: "Countdown reminder" };

export function emailKindLabel(key) {
  const kind = String(key || "").split(":")[0];
  return EMAIL_KIND[kind] || "Email";
}
export function pushKindLabel(key) {
  const parts = String(key || "").split("|");
  return PUSH_KIND[parts[1]] || "Reminder";
}
export function auditActionLabel(action) {
  const map = {
    "subscriptions.update": "Changed a family plan", "subscriptions.insert": "Started a family plan",
    "tickets.update": "Updated a support request", "ticket_messages.insert": "Replied to support",
    "announcements.insert": "Posted an announcement", "announcements.update": "Changed an announcement",
    "admin_emails.insert": "Added a team member", "admin_emails.update": "Changed a team role",
    "admin_emails.delete": "Removed a team member", "saved_replies.insert": "Saved a reply",
    "saved_replies.delete": "Deleted a saved reply", "deletion_requests.update": "Updated a deletion request",
    "marketing.spend_import": "Imported ad spend", "marketing.campaign_save": "Saved a campaign",
    "note.save": "Saved a team note", "deletion.cancel": "Kept an account after a deletion request",
    "deletion.purge_now": "Erased a deletion request", "user.reset_password": "Sent a password reset",
    "user.confirm_email": "Confirmed an email", "user.block": "Blocked sign in", "user.unblock": "Unblocked sign in",
    "user.request_deletion": "Started account deletion", "billing.refund": "Refunded a charge",
    "billing.cancel": "Canceled a subscription", "audit.export": "Exported the audit log"
  };
  return map[action] || String(action || "").replace(/[._]/g, " ");
}
export function looksLikeUuid(v) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ""));
}
export function targetLabel(type, id) {
  if (!id) return "";
  if (String(id).includes("@")) return id;
  if (looksLikeUuid(id)) return type === "person" ? "Person" : type === "ticket" ? "Support request" : "Record";
  if (type === "family" || type === "subscriptions") return "Family " + id;
  if (type === "deletion_request") return "Deletion request";
  if (type === "charge") return "Charge";
  return String(id).length > 24 ? (type || "Record") : id;
}

export async function adminFetch(sb, path, opts = {}) {
  const { data } = await sb.auth.getSession();
  const token = data.session?.access_token;
  const r = await fetch(path, {
    ...opts,
    headers: { "content-type": "application/json", authorization: token ? "Bearer " + token : "", ...(opts.headers || {}) }
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(body.error || "That request failed.");
    err.status = r.status;
    err.waiting = !!body.waiting;
    throw err;
  }
  return body;
}

export function csvCells(line) {
  const out = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { out.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  out.push(cur.trim());
  return out;
}

const CSV_HEAD = { date: "date", day: "date", reporting_starts: "date", platform: "platform", network: "platform", source: "platform", campaign: "campaign", campaign_name: "campaign", utm_campaign: "campaign", spend: "spend", cost: "spend", amount_spent: "spend", amount_spent_usd: "spend", impressions: "impressions", clicks: "clicks", link_clicks: "clicks", conversions: "conversions", results: "conversions" };

export function parseSpend(text, fallback) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) throw new Error("The file needs a header row and at least one row of data.");
  if (lines.length > 5001) throw new Error("Import up to 5,000 rows at a time.");
  const head = csvCells(lines[0]).map(h => CSV_HEAD[h.toLowerCase().replace(/[^a-z_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "")] || null);
  if (!head.includes("date") || !head.includes("spend")) throw new Error("Couldn't find a date and a spend column.");
  return lines.slice(1).map(line => {
    const c = csvCells(line), r = {};
    head.forEach((h, i) => { if (h && c[i] !== undefined) r[h] = c[i]; });
    r.platform = (r.platform || fallback || "").toLowerCase();
    if (!r.platform) throw new Error("Some rows have no platform. Pick one for the whole file.");
    const d = new Date(r.date); if (!r.date || isNaN(d)) throw new Error(`"${r.date || ""}" isn't a date.`);
    r.date = d.toISOString().slice(0, 10);
    r.spend = String(Number(String(r.spend || "0").replace(/[$,\s]/g, "")) || 0);
    for (const k of ["impressions", "clicks", "conversions"]) r[k] = String(Math.round(Number(String(r[k] || "0").replace(/[,\s]/g, "")) || 0));
    return r;
  });
}

export function downloadCsv(name, rows) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const text = [keys.join(","), ...rows.map(r => keys.map(k => esc(r[k])).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
