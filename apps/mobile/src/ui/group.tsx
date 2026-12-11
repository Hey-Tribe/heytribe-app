// The web app's sections: Plan, Kids and Home each hold a few screens, picked from a row of pills at the top
// (GROUPS in apps/web/src/tribe/core.js). The face on the right opens Family and settings.
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSession } from "@/lib/session";
import { useCol } from "@/lib/store";
import type { Member } from "@/lib/types";
import { Face, Ico } from "./art";
import { T } from "./kit";
import { useColors } from "./theme";

export type GroupKey = "plan" | "kids" | "house";
export type ViewKey = "calendar" | "lists" | "meals" | "trips" | "chores" | "routines" | "school" | "baby" | "home" | "health" | "docs" | "contacts" | "sitter";
export const GROUPS: Record<GroupKey, { label: string; icon: string; views: [ViewKey, string][] }> = {
  plan: { label: "Plan", icon: "cal", views: [["calendar", "Calendar"], ["lists", "Lists"], ["meals", "Dinner"], ["trips", "Trips"]] },
  kids: { label: "Kids", icon: "smile", views: [["chores", "Chores"], ["routines", "Routines"], ["school", "School"], ["baby", "Baby"]] },
  house: { label: "Home", icon: "home", views: [["home", "Bills"], ["health", "Health"], ["docs", "Documents"], ["contacts", "Contacts"], ["sitter", "Sitter"]] },
};

export { GroupCtx, useGroupBar } from "./groupCtx";

export function GroupBar({ group, view, onPick, onKidView }: { group: GroupKey; view: ViewKey; onPick: (v: ViewKey) => void; onKidView?: () => void }) {
  const c = useColors(), { me } = useSession();
  const members = useCol<Member>("members");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: c.bg }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6, paddingRight: 16 }} accessibilityRole="tablist">
        {GROUPS[group].views.map(([v, l]) => <GPill key={v} on={v === view} label={l} onPress={() => { if (v !== view) { Haptics.selectionAsync(); onPick(v); } }} />)}
      </ScrollView>
      {onKidView ? <GPill dashed icon="smile" label="Kid view" onPress={onKidView} /> : null}
      <Pressable onPress={() => router.push("/family")} accessibilityRole="button" accessibilityLabel="Family and settings" hitSlop={6}>
        <Face m={members.find(m => m.id === me)} size={34} />
      </Pressable>
    </View>
  );
}

function GPill({ on, label, onPress, dashed, icon }: { on?: boolean; label: string; onPress: () => void; dashed?: boolean; icon?: string }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: !!on }} hitSlop={2}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, minHeight: 38, borderRadius: 999, borderWidth: 1.5,
        borderStyle: dashed ? "dashed" : "solid", borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : c.surface }}>
      {icon ? <Ico n={icon} s={15} sw={2} color={c.sageInk} /> : null}
      <T size={14} weight="medium" color={on ? c.bg : dashed ? c.sageInk : c.muted}>{label}</T>
    </Pressable>
  );
}
