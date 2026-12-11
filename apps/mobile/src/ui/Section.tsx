// One section tab (Plan, Kids or Home): the pill bar on top and the picked screen under it. The last screen
// opened in each section is remembered, like the web app's "ht-last-<group>".
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { useCol } from "@/lib/store";
import type { Member } from "@/lib/types";
import { GROUPS, GroupBar, GroupCtx, type GroupKey, type ViewKey } from "./group";

const last: Partial<Record<GroupKey, ViewKey>> = {};
const listeners = new Set<() => void>();
const TAB: Record<GroupKey, string> = { plan: "/plan", kids: "/kids", house: "/house" };
/** Open one screen inside a section, from anywhere (search, Today's panels). */
export function openView(v: ViewKey) {
  const g = (Object.keys(GROUPS) as GroupKey[]).find(x => GROUPS[x].views.some(y => y[0] === v));
  if (!g) return;
  last[g] = v; listeners.forEach(f => f());
  router.navigate(TAB[g] as never);
}

export function Section({ group, screens }: { group: GroupKey; screens: Partial<Record<ViewKey, React.ComponentType>> }) {
  const [view, setView] = useState<ViewKey>(last[group] || GROUPS[group].views[0][0]);
  const members = useCol<Member>("members");
  const pick = (v: ViewKey) => { last[group] = v; setView(v); };
  useEffect(() => { const f = () => { const v = last[group]; if (v) setView(v); }; listeners.add(f); return () => { listeners.delete(f); }; }, [group]);
  const kids = members.filter(m => m.style === "kid");
  const kidView = group === "kids" && kids.length ? () => {
    if (kids.length === 1) return router.push(`/kid/${kids[0].id}`);
    Alert.alert("Kid view", "Whose view?", [...kids.map(k => ({ text: k.name, onPress: () => router.push(`/kid/${k.id}`) })), { text: "Cancel", style: "cancel" as const }]);
  } : undefined;
  const Screen = screens[view];
  return (
    <GroupCtx.Provider value={<GroupBar group={group} view={view} onPick={pick} onKidView={kidView} />}>
      {Screen ? <Screen key={view} /> : null}
    </GroupCtx.Provider>
  );
}
