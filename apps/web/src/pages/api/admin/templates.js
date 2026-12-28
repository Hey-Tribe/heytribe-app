import { watch } from "../../../lib/api/_watch.js";
import { requireAdmin } from "../../../lib/api/_admin.js";
import { T, AUTH } from "../../../lib/api/_email.js";

const LABELS = {
  welcome: "Welcome a new family", joinRequest: "Someone asked to join", approved: "Join request approved",
  trialEnding: "Trial ending soon", premiumStarted: "Premium started", paymentProblem: "Payment problem",
  premiumCanceled: "Premium ended", deletion: "Deletion received", supportReceipt: "Support receipt",
  supportReply: "Support reply", teamAlert: "New support request for the team",
  confirm: "Confirm email", magic: "Login link", reset: "Reset password", invite: "Invite", change: "Change email"
};

const PREVIEWS = {
  welcome: () => T.welcome({ tribe: "The Sample Family", code: "SAMPLE" }),
  joinRequest: () => T.joinRequest({ who: "Alex", tribe: "The Sample Family" }),
  approved: () => T.approved({ tribe: "The Sample Family", role: "parent" }),
  trialEnding: () => T.trialEnding({ tribe: "The Sample Family", ends: new Date().toISOString() }),
  premiumStarted: () => T.premiumStarted({ tribe: "The Sample Family", period_end: new Date().toISOString() }),
  paymentProblem: () => T.paymentProblem({ tribe: "The Sample Family" }),
  premiumCanceled: () => T.premiumCanceled({ tribe: "The Sample Family" }),
  deletion: () => T.deletion({ kind: "account" }),
  supportReceipt: () => T.supportReceipt({ number: 1001, name: "Alex", subject: "Help with reminders" }),
  supportReply: () => T.supportReply({ number: 1001, name: "Alex", subject: "Help with reminders", body: "Thanks for writing. We are looking into this.", source: "app" }),
  teamAlert: () => T.teamAlert({ number: 1001, subject: "Help with reminders", name: "Alex", email: "alex@example.com", body: "Reminders did not arrive.", source: "app" }),
  confirm: () => AUTH.confirm(),
  magic: () => AUTH.magic(),
  reset: () => AUTH.reset(),
  invite: () => AUTH.invite(),
  change: () => AUTH.change()
};

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
  const auth = await requireAdmin(req, ["owner", "admin", "support", "marketing", "readonly"]);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const name = String(req.query.name || "");
  if (!name) {
    return res.status(200).json({
      templates: Object.keys(PREVIEWS).map(id => ({ id, name: LABELS[id] || id, subject: PREVIEWS[id]().subject }))
    });
  }
  if (!PREVIEWS[name]) return res.status(404).json({ error: "That template was not found." });
  const t = PREVIEWS[name]();
  res.status(200).json({ id: name, name: LABELS[name] || name, subject: t.subject, html: t.html, text: t.text || "" });
}

export default watch(handler);
