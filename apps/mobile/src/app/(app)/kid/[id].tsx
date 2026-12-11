import { Pressable, ScrollView, useColorScheme, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCol, useFamily } from "@/lib/store";
import { DOW, eventsOn, todayKey } from "@/lib/dates";
import { fmtT } from "@/lib/today";
import { fromHHMM } from "@/lib/entities";
import { choreOn, weekStars } from "@/lib/family";
import type { Chore, Event, Member, Routine } from "@/lib/types";
import { T } from "@/ui/kit";
import { Face, Ico } from "@/ui/art";
import { Empty, Eyebrow, GhostBtn } from "@/ui/web";
import { useSave } from "@/ui/useSave";
import { MEMBER, useColors } from "@/ui/theme";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// A big, simple screen for one kid: today's plans, their routines and chores. Same as Kid view on the web.
export default function Kid() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fam = useFamily(), save = useSave(), c = useColors(), insets = useSafeAreaInsets(), dark = useColorScheme() === "dark";
  const m = useCol<Member>("members").find(x => x.id === id);
  const events = useCol<Event>("events").filter(e => e.title && e.date);
  const routines = useCol<Routine>("routines").filter(r => r.member === id).sort((a, b) => fromHHMM(a.time || "99:00") - fromHHMM(b.time || "99:00"));
  const chores = useCol<Chore>("chores");
  const k = todayKey(), ti = (new Date().getDay() + 6) % 7;
  if (!m) return null;
  const evs = eventsOn(events, k).filter(e => e.member === id || e.member === "all");
  const mine = chores.filter(ch => ch.member === id && choreOn(ch, k));
  const stars = weekStars(chores, id);

  // the web's big steps: a square box that fills sage for routine steps and rose with a star for chores
  const big = (on: boolean, label: string, onPress: () => void, star = false) => {
    const tone = star ? c.rose : c.sage;
    return (
      <Pressable key={label} onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}
        style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 20, backgroundColor: c.surface, borderWidth: 2, borderColor: on ? tone : c.line }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, borderWidth: 3, borderColor: on ? tone : c.faint, backgroundColor: on ? tone : "transparent", alignItems: "center", justifyContent: "center" }}>
          {on ? <Ico n={star ? "star" : "tick"} s={24} sw={star ? 2 : 3.2} color="#fff" /> : null}
        </View>
        <T size={20} weight="medium" strike={on} color={on ? c.muted : c.ink} style={{ flex: 1 }}>{label}</T>
      </Pressable>
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40, gap: 22 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Face m={m} size={76} />
        <View style={{ flex: 1 }}>
          <T size={30} weight="bold" color={c.sageInk} style={{ lineHeight: 32 }}>Hi {m.name}!</T>
          <T size={30} weight="bold" style={{ lineHeight: 34 }}>{DAYS[ti] || DOW[ti]}</T>
        </View>
        <GhostBtn label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace("/family"))} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 22, backgroundColor: (dark ? MEMBER.dark : MEMBER.light).rose }}>
        <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: MEMBER.dot.rose, alignItems: "center", justifyContent: "center" }}><Ico n="star" s={26} sw={2} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <T size={30} weight="bold" style={{ lineHeight: 32 }}>{stars} {stars === 1 ? "star" : "stars"}</T>
          <T size={14} color={c.roseInk}>this week{m.reward ? " · saving for " + m.reward : ""}</T>
        </View>
      </View>
      {evs.length ? <View style={{ gap: 10 }}><Eyebrow>Today</Eyebrow>
        {evs.map(e => <View key={e.id} style={{ flexDirection: "row", gap: 16, alignItems: "center", paddingVertical: 14, paddingHorizontal: 16, borderRadius: 20, backgroundColor: c.surface, borderWidth: 2, borderColor: c.line }}>
          <T size={19} weight="bold" style={{ width: 72 }}>{e.allDay ? "All day" : fmtT(e.start)}</T><T size={20} weight="medium" style={{ flex: 1 }}>{e.title}</T></View>)}</View> : null}
      {routines.map(r => {
        const done = r.done?.[k] || {};
        return <View key={r.id} style={{ gap: 10 }}>
          <Eyebrow>{r.name}{r.time ? " · " + fmtT(fromHHMM(r.time)) : ""}</Eyebrow>
          {(r.steps || []).map(s => big(!!done[s.id], s.text, () => save(fam.merge("routines", r.id, { done: { [k]: { [s.id]: !done[s.id] } } }))))}
        </View>;
      })}
      {mine.length ? <View style={{ gap: 10 }}><Eyebrow>Chores</Eyebrow>
        {mine.map(ch => { const on = !!ch.done?.[k]; return big(on, ch.title, () => save(fam.merge("chores", ch.id, { done: { [k]: on ? null : true } })), true); })}</View> : null}
      {!evs.length && !routines.length && !mine.length ? <Empty hand="nothing to do today!" body="Ask a grown-up to add chores or a routine." /> : null}
    </ScrollView>
  );
}
