import { watch } from "../../../lib/api/_watch.js";
import { adminLog, requireAdmin } from "../../../lib/api/_admin.js";

const JOBS = {
  reminders: "/api/reminders",
  "daily-metrics": "/api/cron/daily-metrics"
};

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const auth = await requireAdmin(req, ["owner", "admin"]);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const job = String(req.body?.job || "");
  const reason = String(req.body?.reason || "").trim();
  const confirm = String(req.body?.confirm || "").trim();
  if (!JOBS[job]) return res.status(400).json({ error: "Pick reminders or daily metrics." });
  if (!reason) return res.status(400).json({ error: "Give a reason for running this job." });
  if (confirm !== "RUN") return res.status(400).json({ error: "Type RUN to confirm." });
  if (!process.env.CRON_SECRET) return res.status(503).json({ error: "Waiting on the cron secret.", waiting: true });
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || "http";
  const r = await fetch(`${proto}://${host}${JOBS[job]}`, {
    method: "GET",
    headers: { authorization: "Bearer " + process.env.CRON_SECRET }
  });
  const body = await r.json().catch(() => ({}));
  await adminLog(auth.token, "job.run", "job", job, { reason, after: { status: r.status } });
  if (r.status >= 400) return res.status(502).json({ error: body.error || "The job did not finish.", detail: body });
  return res.status(200).json({ ok: true, job, result: body });
}

export default watch(handler);
