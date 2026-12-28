import { watch } from "../../../lib/api/_watch.js";
import { cronAllowed } from "../../../lib/api/_cron.js";
import { sbServerHeaders as sbHeaders, sbUrl } from "../../../lib/api/_sb.js";
import { recordJob } from "../../../lib/api/_jobs.js";
// Daily numbers for the Squared Away Labs dashboard (app_daily_metrics), recomputed for the last 3 days.
// Vercel Cron calls this at 01:30 UTC with the CRON_SECRET bearer.
// It also runs the 30-day deletion purge. A failed purge is reported (Sentry + a non-200 answer) so it can't
// hide behind a 200 the way it did before; the daily numbers are still written first.
async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (!cronAllowed(req)) return res.status(401).json({ error: "no" });
  try {
    const result = await runDaily();
    await recordJob("daily-metrics", true, null, result);
    return res.status(200).json({ ok: true, ...result });
  } catch (err) {
    await recordJob("daily-metrics", false, err && err.message ? err.message : String(err));
    if (!res.headersSent) return res.status(500).json({ error: err && err.message ? err.message : "Daily metrics failed." });
    throw err;
  }
}

async function runDaily() {
  const r = await fetch(`${sbUrl()}/rest/v1/rpc/cron_daily_metrics`, {
    method: "POST",
    headers: sbHeaders({ "content-type": "application/json" }),
    body: JSON.stringify({ p_secret: process.env.CRON_SECRET, p_days: 3 })
  });
  if (!r.ok) throw new Error("cron_daily_metrics " + r.status + " " + (await r.text()).slice(0, 200));
  const rows = await r.json();
  let purged = 0;
  let purgeError = null;
  try {
    const pr = await fetch(`${sbUrl()}/rest/v1/rpc/cron_purge_expired_deletions`, {
      method: "POST",
      headers: sbHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({ p_secret: process.env.CRON_SECRET })
    });
    if (pr.ok) purged = await pr.json();
    else purgeError = "cron_purge_expired_deletions " + pr.status + " " + (await pr.text()).slice(0, 200);
  } catch (err) {
    purgeError = "cron_purge_expired_deletions " + (err && err.message ? err.message : String(err));
  }
  if (purgeError) {
    console.error("[daily-metrics] deletion purge failed:", purgeError);
    throw new Error("deletion purge failed: " + purgeError);
  }
  return { rows, purged };
}
export default watch(handler);
