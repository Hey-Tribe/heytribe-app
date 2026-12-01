// Product analytics: the shared Squared Away Labs PostHog project.
// Every event carries app "hey-tribe" and the platform. People are identified as "hey-tribe:<Supabase user id>";
// emails and names are never sent. Events are the shared list in EVENTS (docs/analytics-events.md in the
// Squared Away Labs repo). Moves to packages/shared with the monorepo.
import posthog from "posthog-js";

export const APP = "hey-tribe";
export const EVENTS = ["signed_up", "signed_in", "onboarding_completed", "activated", "key_action", "paywall_viewed",
  "trial_started", "subscribed", "subscription_canceled", "invite_sent", "feedback_sent"];
const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || "phc_n8UZg3Q74nLoh4pjBwyuPyBnYh5peYuVQbZHn8MsrQF4";
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
// fields that could carry personal details are dropped from every event
const BLOCK = /mail|name|phone|address|^text$|^body$|^note$/i;

let on = false;
export function platform() {
  const c = typeof window !== "undefined" && window.Capacitor;
  const p = c && c.getPlatform && c.getPlatform();
  return p === "ios" || p === "android" ? p : "web";
}
export function initAnalytics() {
  if (on || typeof window === "undefined" || !KEY) return;
  posthog.init(KEY, { api_host: HOST, person_profiles: "identified_only", persistence: "localStorage", autocapture: false,
    capture_pageview: true, disable_session_recording: true, mask_all_text: true, ip: false });
  posthog.register({ app: APP, platform: platform() });
  on = true;
  // older code calls window.__track(name, props)
  window.__track = track;
}
export const distinctId = uid => APP + ":" + uid;
export function identify(uid) { if (on && uid) posthog.identify(distinctId(uid)); }
export function resetAnalytics() { if (on) posthog.reset(); if (on) posthog.register({ app: APP, platform: platform() }); }
export function clean(props = {}) {
  const out = {};
  for (const [k, v] of Object.entries(props || {})) if (!BLOCK.test(k) && (v == null || ["string", "number", "boolean"].includes(typeof v))) out[k] = v;
  return out;
}
export function track(event, props) {
  if (!on || !EVENTS.includes(event)) return;
  posthog.capture(event, clean(props));
}
// Sign-in events from Supabase auth. signed_up when the account is new (made or confirmed in the last 10 minutes).
export function trackAuth(client) {
  client.auth.onAuthStateChange((ev, s) => {
    if (ev === "SIGNED_OUT") { resetAnalytics(); return; }
    if (ev !== "SIGNED_IN" || !s || !s.user) return;
    identify(s.user.id);
    const k = "ph_in_" + s.user.id;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch (e) { }
    const m = (s.user.app_metadata && s.user.app_metadata.provider) || "email";
    const fresh = t => t && Date.now() - new Date(t).getTime() < 600000;
    if (fresh(s.user.created_at) || (m === "email" && fresh(s.user.email_confirmed_at || s.user.confirmed_at))) track("signed_up", { method: m });
    track("signed_in", { method: m });
  });
}
