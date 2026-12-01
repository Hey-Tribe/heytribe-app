// Scheduled jobs: Vercel Cron calls these routes with "Authorization: Bearer <CRON_SECRET>" (Vercel adds the header
// when CRON_SECRET is set on the project). Anything else is turned away. CRON_SECRET lives on the App project only.
import crypto from "node:crypto";

export function cronAllowed(req) {
  const want = process.env.CRON_SECRET;
  if (!want) return false;
  const h = String((req.headers && req.headers.authorization) || "");
  // TRANSITION: the old Supabase pg_cron job sends x-cron-secret; drop this once it is unscheduled.
  const got = h.startsWith("Bearer ") ? h.slice(7) : String((req.headers && req.headers["x-cron-secret"]) || "");
  const a = Buffer.from(got), b = Buffer.from(want);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  // one line per scheduled run, so the Vercel logs show which scheduler called (no secrets logged)
  if (ok) console.log(`[cron] ${String((req && req.url) || "").split("?")[0]} via ${h.startsWith("Bearer ") ? "vercel-cron" : "supabase-pg_cron"}`);
  return ok;
}
