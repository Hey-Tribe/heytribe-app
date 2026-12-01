// Forced update: the server keeps the oldest app version still allowed per platform
// (app_versions table, GET /api/app-version?platform=ios|android -> { min }). Older apps show a full-screen
// "Update HeyTribe" message. Any error lets the app open, so nobody is locked out by a network hiccup.
import { Platform } from "react-native";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { SITE } from "./config";

export const STORE_URL = Platform.OS === "ios"
  ? "itms-apps://apps.apple.com/app/id6836027831"
  : "market://details?id=app.heytribe.android";
export const STORE_WEB_URL = Platform.OS === "ios"
  ? "https://apps.apple.com/app/id6836027831"
  : "https://play.google.com/store/apps/details?id=app.heytribe.android";

const parts = (v: string) => String(v || "0").split(".").map(n => parseInt(n, 10) || 0);
// true when version a is older than b ("1.2" < "1.10.0")
export function isOlder(a: string, b: string): boolean {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length, 3); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d !== 0) return d < 0;
  }
  return false;
}

export const appVersion = () => Application.nativeApplicationVersion || Constants.expoConfig?.version || "0.0.0";

export async function needsUpdate(): Promise<boolean> {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return false;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(`${SITE}/api/app-version?platform=${Platform.OS}`, { signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) return false;
    const { min } = await r.json();
    return typeof min === "string" && isOlder(appVersion(), min);
  } catch {
    return false;
  }
}
