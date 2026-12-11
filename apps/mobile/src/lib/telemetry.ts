// Errors (Sentry) and product analytics (the shared PostHog project) for the phone app.
// Every event carries app "hey-tribe" and the platform; people are identified as "hey-tribe:<user id>".
// No emails or names are ever sent. Release = app version + build, so Sentry matches the uploaded source maps.
import * as Sentry from "@sentry/react-native";
import PostHog from "posthog-react-native";
import * as Application from "expo-application";
import { Platform } from "react-native";
import { APP_SLUG, EVENTS, POSTHOG_HOST, POSTHOG_KEY, SENTRY_DSN, cleanProps, distinctId, type EventName } from "@heytribe/shared";

const platform = Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : "web";
const version = Application.nativeApplicationVersion || "dev";
const build = Application.nativeBuildVersion || "0";

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN || SENTRY_DSN,
  release: `${Application.applicationId || "app.heytribe"}@${version}+${build}`,
  dist: build,
  environment: __DEV__ ? "development" : "production",
  sendDefaultPii: false,
  tracesSampleRate: 0,
  initialScope: { tags: { app: APP_SLUG, platform } },
});
export { Sentry };

export const posthog = new PostHog(process.env.EXPO_PUBLIC_POSTHOG_KEY || POSTHOG_KEY, {
  host: POSTHOG_HOST, captureAppLifecycleEvents: false, disabled: __DEV__ || platform === "web",
  // the browser preview has no file storage; the phone builds keep PostHog's default
  ...(platform === "web" ? { persistence: "memory" as const } : {}),
});
posthog.register({ app: APP_SLUG, platform });

export function track(event: EventName, props?: Record<string, unknown>) {
  if (!EVENTS.includes(event)) return;
  posthog.capture(event, cleanProps(props) as Record<string, string | number | boolean | null>);
}
export function identify(userId: string | null) {
  if (userId) posthog.identify(distinctId(userId));
  else { posthog.reset(); posthog.register({ app: APP_SLUG, platform }); }
}
// Open with heytribe://sentry-test to send one deliberate test error (used to check releases and source maps).
export function sentryTest() {
  Sentry.captureException(new Error(`HeyTribe ${platform} Sentry test error (deliberate)`));
}
