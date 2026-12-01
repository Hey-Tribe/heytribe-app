// Server-side events for the shared PostHog project (billing changes that happen in webhooks).
// Same rules as the browser: app "hey-tribe", id "hey-tribe:<user id>", no emails or names.
const KEY = () => process.env.NEXT_PUBLIC_POSTHOG_KEY || "phc_n8UZg3Q74nLoh4pjBwyuPyBnYh5peYuVQbZHn8MsrQF4";
const HOST = () => process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
export async function capture(event, userId, props = {}) {
  if (!userId) return false;
  try {
    const r = await fetch(HOST() + "/i/v0/e/", {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(3000),
      body: JSON.stringify({ api_key: KEY(), event, distinct_id: "hey-tribe:" + userId,
        properties: { app: "hey-tribe", platform: props.platform || "web", ...props, $process_person_profile: false } })
    });
    return r.ok;
  } catch (e) { return false; }
}
