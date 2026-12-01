// Supabase settings for server calls: the new publishable key (sb_publishable_...), sent as the apikey header.
// It isn't a JWT, so a signed-in person's token goes in the Authorization header on its own.
import { sbUrl, sbPublishableKey } from "../env.js";

export { sbUrl };
export const sbKey = () => sbPublishableKey();
export function sbHeaders(extra = {}) {
  return { apikey: sbKey(), ...extra };
}
