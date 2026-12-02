// Scheduled jobs: Vercel Cron calls these routes with "Authorization: Bearer <CRON_SECRET>" (Vercel adds the header
// when CRON_SECRET is set on the project). Anything else is turned away. CRON_SECRET lives on the App project only.
import crypto from "node:crypto";

export function cronAllowed(req) {
  const want = process.env.CRON_SECRET;
  if (!want) return false;
  const h = String((req.headers && req.headers.authorization) || "");
  if (!h.startsWith("Bearer ")) return false;
  const a = Buffer.from(h.slice(7)), b = Buffer.from(want);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  // one line per scheduled run in the Vercel logs (no secrets logged)
  if (ok) console.log(`[cron] ${String((req && req.url) || "").split("?")[0]}`);
  return ok;
}
