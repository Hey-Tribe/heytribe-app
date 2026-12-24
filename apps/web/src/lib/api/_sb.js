// Supabase settings for server calls: the new publishable key (sb_publishable_...), sent as the apikey header.
// It isn't a JWT, so a signed-in person's token goes in the Authorization header on its own.
import { sbUrl, sbPublishableKey } from "../env.js";

export { sbUrl };
export const sbKey = () => sbPublishableKey();
export function sbHeaders(extra = {}) {
  return { apikey: sbKey(), ...extra };
}

// Server-only calls to the secret-taking database functions (billing_sync, reminder_feed, email_feed and similar).
// Uses the Supabase secret key (sb_secret_...) when it is set in Vercel, so those functions can be closed to
// signed-out visitors. Falls back to the publishable key until then, so nothing breaks during the switch.
// Never send a person's token with these headers, and never import this into browser code.
export const sbSecretKey = () => {
  const k = process.env.SUPABASE_SECRET_KEY;
  return k && k.startsWith("sb_secret_") ? k : null;
};
export const hasSecretKey = () => Boolean(sbSecretKey());
export function sbServerHeaders(extra = {}) {
  return { apikey: sbSecretKey() || sbKey(), ...extra };
}
