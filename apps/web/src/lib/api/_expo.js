// Phone reminders through Expo's push service (expo-notifications in apps/mobile). Rows in push_subscriptions
// look like "expo:ExponentPushToken[...]". Expo hands each message to Apple or Google with the push keys stored
// in the EAS project. EXPO_ACCESS_TOKEN is only needed if "enhanced push security" is turned on in Expo.
const URL = "https://exp.host/--/api/v2/push/send";
export const expoReady = () => true;
export const isExpo = endpoint => String(endpoint || "").startsWith("expo:");

// Send one message. Returns { ok, dead }: dead means the app was removed or the token is no longer valid.
export async function expoSend({ token, title, body, url, tag }) {
  const headers = { "content-type": "application/json", accept: "application/json" };
  if (process.env.EXPO_ACCESS_TOKEN) headers.authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  try {
    const r = await fetch(URL, { method: "POST", headers, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ to: token, title, body, sound: "default", data: { url, tag }, channelId: "default" }) });
    const j = await r.json().catch(() => ({}));
    const t = Array.isArray(j.data) ? j.data[0] : j.data;
    if (r.ok && t && t.status === "ok") return { ok: true, dead: false };
    const err = t && t.details && t.details.error;
    return { ok: false, dead: err === "DeviceNotRegistered" };
  } catch (e) {
    return { ok: false, dead: false };
  }
}
