import { watch } from "../../../lib/api/_watch.js";
import { adminLog, requireAdmin } from "../../../lib/api/_admin.js";
import { recordJob } from "../../../lib/api/_jobs.js";
import { runReminders } from "../reminders.js";
import { runDaily } from "../cron/daily-metrics.js";

async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const auth = await requireAdmin(req, ["owner", "admin"]);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const job = String(req.body?.job || "");
  const reason = String(req.body?.reason || "").trim();
  const confirm = String(req.body?.confirm || "").trim();
  if (job !== "reminders" && job !== "daily-metrics") return res.status(400).json({ error: "Pick reminders or daily metrics." });
  if (!reason) return res.status(400).json({ error: "Give a reason for running this job." });
  if (confirm !== "RUN") return res.status(400).json({ error: "Type RUN to confirm." });
  if (!process.env.CRON_SECRET) return res.status(503).json({ error: "Waiting on the cron secret.", waiting: true });
  try {
    const result = job === "reminders" ? await runReminders() : await runDaily();
    const mailFailed = job === "reminders" && result.mail && result.mail.error;
    await recordJob(job, !mailFailed, mailFailed ? result.mail.error : null, result);
    await adminLog(auth.token, "job.run", "job", job, { reason, after: { ok: !mailFailed } });
    if (mailFailed) return res.status(500).json({ error: "Reminder mail failed.", result });
    return res.status(200).json({ ok: true, job, result });
  } catch (err) {
    await recordJob(job, false, err && err.message ? err.message : String(err));
    throw err;
  }
}

export default watch(handler);
