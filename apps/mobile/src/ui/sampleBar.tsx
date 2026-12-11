import { Pressable, Text, View } from "react-native";
import { useSession } from "@/lib/session";
import { SAMPLE } from "@/lib/config";
import { font, useColors } from "./theme";

/** The dark "Sample family" strip the web app shows on every screen. */
export function SampleBar() {
  const c = useColors(), { code, families, open, session } = useSession();
  if (code !== SAMPLE) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, backgroundColor: c.deep, borderRadius: 14,
      paddingVertical: 10, paddingLeft: 14, paddingRight: 12, marginBottom: 12 }}>
      <Text style={{ flex: 1, color: "#fff", fontSize: 13, fontFamily: font.regular }}>Sample family. Changes stay on this device.</Text>
      <Pressable onPress={() => (session && families[0] ? open(families[0].tribe_code) : open(null))} accessibilityRole="button"
        style={{ backgroundColor: "#fff", borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 }}>
        <Text style={{ color: c.deep, fontSize: 12.5, fontFamily: font.semibold }}>{session && families[0] ? "Back to my tribe" : "Make my own"}</Text>
      </Pressable>
    </View>
  );
}

