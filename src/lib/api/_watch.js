// Sends errors thrown inside an API function to Sentry (@sentry/nextjs, started in src/instrumentation.js).
// Wrap a handler: export default watch(handler), or watchWeb(fn) for `export async function POST(request)`.
import * as Sentry from "@sentry/nextjs";

async function report(err, route, method) {
  if (!Sentry.getClient()) { console.error("watch (not reporting):", err); return; }
  Sentry.withScope(scope => { scope.setTag("route", route); scope.setTag("method", method); Sentry.captureException(err); });
  await Sentry.flush(2000).catch(() => {});
}

export const watch = handler => async (req, res) => {
  try {
    return await handler(req, res);
  } catch (err) {
    await report(err, req && req.url ? String(req.url).split("?")[0] : "unknown", req && req.method);
    if (res && !res.headersSent) res.status(500).json({ error: "Something went wrong" });
  }
};

export const watchWeb = fn => async request => {
  try {
    return await fn(request);
  } catch (err) {
    await report(err, new URL(request.url).pathname, request.method);
    return new Response(JSON.stringify({ error: "Something went wrong" }), { status: 500, headers: { "content-type": "application/json" } });
  }
};
