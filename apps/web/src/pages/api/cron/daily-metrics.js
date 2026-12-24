import { watch } from "../../../lib/api/_watch.js";
import { cronAllowed } from "../../../lib/api/_cron.js";
import { sbServerHeaders as sbHeaders, sbUrl } from "../../../lib/api/_sb.js";
// Daily numbers for the Squared Away Labs dashboard (app_daily_metrics), recomputed for the last 3 days.
// Vercel Cron calls this at 01:30 UTC with the CRON_SECRET bearer.
async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (!cronAllowed(req)) return res.status(401).json({ error: "no" });
  const r = await fetch(`${sbUrl()}/rest/v1/rpc/cron_daily_metrics`, {
    method: "POST",
    headers: sbHeaders({ "content-type": "application/json" }),
    body: JSON.stringify({ p_secret: process.env.CRON_SECRET, p_days: 3 })
  });
  if (!r.ok) throw new Error("cron_daily_metrics " + r.status + " " + (await r.text()).slice(0, 200));
  const rows = await r.json();
  let purged = 0;
  try {
    const pr = await fetch(`${sbUrl()}/rest/v1/rpc/cron_purge_expired_deletions`, {
      method: "POST",
      headers: sbHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({ p_secret: process.env.CRON_SECRET })
    });
    if (pr.ok) purged = await pr.json();
  } catch {}
  res.status(200).json({ ok: true, rows, purged });
}
export default watch(handler);
