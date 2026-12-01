// The shared Squared Away Labs analytics events. Every event carries app "hey-tribe" and the platform;
// people are identified as "hey-tribe:<Supabase user id>". Never send emails or names as properties.
import { APP_SLUG } from "./constants.ts";

export const EVENTS = ["signed_up", "signed_in", "onboarding_completed", "activated", "key_action", "paywall_viewed",
  "trial_started", "subscribed", "subscription_canceled", "invite_sent", "feedback_sent"] as const;
export type EventName = (typeof EVENTS)[number];
export type Platform = "web" | "ios" | "android";
export const distinctId = (userId: string) => `${APP_SLUG}:${userId}`;
// Property names that could carry personal details are dropped from every event.
const BLOCK = /mail|name|phone|address|^text$|^body$|^note$/i;
export function cleanProps(props: Record<string, unknown> = {}): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(props || {})) {
    if (BLOCK.test(k)) continue;
    if (v === null || v === undefined) out[k] = null;
    else if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[k] = v;
  }
  return out;
}
