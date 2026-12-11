import { Pressable, View } from "react-native";
import { Tabs, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Ico, Mark } from "@/ui/art";
import { T } from "@/ui/kit";
import { useColors } from "@/ui/theme";
import { openHeyTribe } from "@/ui/HeyTribe";

// The web app's bottom bar: Today, Plan, the Hey Tribe button in the middle, Kids, Home.
const TABS: Record<string, { label: string; icon: string }> = {
  index: { label: "Today", icon: "sun" }, plan: { label: "Plan", icon: "cal" }, kids: { label: "Kids", icon: "smile" }, house: { label: "Home", icon: "home" },
};

type BarProps = { state: { index: number; routes: { name: string }[] } };
function Tab({ name, on, onGo }: { name: string; on: boolean; onGo: () => void }) {
  const c = useColors(), t = TABS[name];
  return (
    <Pressable onPress={() => { if (!on) { Haptics.selectionAsync(); onGo(); } }} accessibilityRole="tab" accessibilityState={{ selected: on }}
      accessibilityLabel={t.label} style={{ width: 60, alignItems: "center", gap: 3 }}>
      <Ico n={t.icon} s={24} sw={on ? 2 : 1.7} color={on ? c.ink : c.barFaint} />
      <T size={11} weight="medium" color={on ? c.ink : c.barFaint}>{t.label}</T>
    </Pressable>
  );
}

function Bar({ state }: BarProps) {
  const c = useColors(), insets = useSafeAreaInsets();
  const routes = state.routes.map((r, i) => ({ name: r.name, i }));
  const left = routes.filter(r => r.name === "index" || r.name === "plan"), right = routes.filter(r => r.name === "kids" || r.name === "house");
  return (
    <View style={{ backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.line, paddingBottom: Math.max(6, insets.bottom - 12) }}>
      <View style={{ height: 58, flexDirection: "row", justifyContent: "space-around", alignItems: "flex-start", paddingTop: 8 }}>
        {left.map(r => <Tab key={r.name} name={r.name} on={state.index === r.i} onGo={() => router.navigate((r.name === "index" ? "/" : "/" + r.name) as never)} />)}
        <Pressable onPress={openHeyTribe} accessibilityRole="button" accessibilityLabel="Hey Tribe"
          style={{ marginTop: -20, shadowColor: "#2F3B45", shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }}>
          <Mark w={48} />
        </Pressable>
        {right.map(r => <Tab key={r.name} name={r.name} on={state.index === r.i} onGo={() => router.navigate((r.name === "index" ? "/" : "/" + r.name) as never)} />)}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs tabBar={p => <Bar {...(p as unknown as BarProps)} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="kids" />
      <Tabs.Screen name="house" />
    </Tabs>
  );
}
