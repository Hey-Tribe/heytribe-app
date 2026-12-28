import { sbServerHeaders as sbHeaders, sbUrl } from "./_sb.js";

export async function recordJob(job, ok, error, detail) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return;
  try {
    await fetch(`${sbUrl()}/rest/v1/rpc/cron_record_job`, {
      method: "POST",
      headers: sbHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({
        p_secret: secret,
        p_job: job,
        p_ok: !!ok,
        p_error: error ? String(error).slice(0, 500) : null,
        p_detail: detail || {}
      })
    });
  } catch (e) {
    console.error("[job]", job, e && e.message ? e.message : e);
  }
}
