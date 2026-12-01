// Full-screen message shown when this app version is older than the minimum the server allows.
import { useEffect, useState } from "react";
import { AppState, Linking, Pressable, Text, View } from "react-native";
import { needsUpdate, STORE_URL, STORE_WEB_URL } from "@/lib/version";
import { useColors } from "@/ui/theme";

export function UpdateGate({ children }: { children: React.ReactNode }) {
  const [old, setOld] = useState(false);
  const c = useColors();
  useEffect(() => {
    const check = () => { needsUpdate().then(setOld); };
    check();
    const sub = AppState.addEventListener("change", s => { if (s === "active") check(); });
    return () => sub.remove();
  }, []);
  if (!old) return <>{children}</>;
  const open = () => Linking.openURL(STORE_URL).catch(() => Linking.openURL(STORE_WEB_URL));
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 }}>
      <Text accessibilityRole="header" style={{ fontFamily: "AtkinsonHyperlegibleNext_700Bold", fontSize: 26, color: c.ink, textAlign: "center" }}>Update HeyTribe</Text>
      <Text style={{ fontFamily: "AtkinsonHyperlegibleNext_400Regular", fontSize: 17, lineHeight: 24, color: c.ink, textAlign: "center" }}>
        This version is too old to keep your family&apos;s plans in sync. Update to the newest version to keep going. Everything you added is safe.
      </Text>
      <Pressable accessibilityRole="button" onPress={open}
        style={{ backgroundColor: c.sageBtn, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 999, minHeight: 48, justifyContent: "center" }}>
        <Text style={{ fontFamily: "AtkinsonHyperlegibleNext_600SemiBold", fontSize: 17, color: c.onSage }}>Update now</Text>
      </Pressable>
    </View>
  );
}
