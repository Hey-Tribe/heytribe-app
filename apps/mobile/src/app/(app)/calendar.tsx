// Calendar: the web app's week strip and a lane per person (apps/web/src/tribe/views/Plan.jsx, Calendar).
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useCol, useFamily } from "@/lib/store";
import { useSession } from "@/lib/session";
import { addDays, DOW, dowIdx, eventsOn, nowMin, todayKey, ymd } from "@/lib/dates";
import { memberName, monday, sortMembers } from "@/lib/family";
import { fmtT } from "@/lib/today";
import type { Event, Member } from "@/lib/types";
import { Page, T, useToast } from "@/ui/kit";
import { Face } from "@/ui/art";
import { EventSheet } from "@/ui/EventSheet";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";
import { AddBtn, Eyebrow, HandNote, IconBtn, mix, okTone, useTone, WhoFace } from "@/ui/web";

const DOW_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const H0 = 7, H1 = 21, PX = 40, GUTTER = 38;

export default function Calendar() {
  const fam = useFamily(), save = useSave(), toast = useToast(), c = useColors(), tone = useTone();
  const { me } = useSession();
  const lanes = sortMembers(useCol<Member>("members"));
  const events = useCol<Event>("events").filter(e => e.title && e.date);
  const k = todayKey();
  const [week, setWeek] = useState(0), [sel, setSel] = useState(k), [width, setWidth] = useState(0);
  const [edit, setEdit] = useState<{ e: Partial<Event>; day?: string } | null>(null);
  const base = addDays(monday(new Date()), week * 7);
  const n = lanes.length || 1, laneW = (width - GUTTER) / n;
  const colorOf = (id?: string) => (id === "all" ? "sage" : okTone(lanes.find(m => m.id === id)?.color));
  const evs = eventsOn(events, sel), sd = new Date(Number(sel.slice(0, 4)), Number(sel.slice(5, 7)) - 1, Number(sel.slice(8)));
  const alld = evs.filter(e => e.allDay), timed = evs.filter(e => !e.allDay);
  const inGrid = timed.filter(e => !(e.end / 60 <= H0 || e.start / 60 >= H1)), outside = timed.filter(e => e.end / 60 <= H0 || e.start / 60 >= H1);
  const busy = (e: Event) => !e.driver ? null : evs.find(o => o.id !== e.id && o.member === e.driver && o.start < e.end && o.end > e.start - 30);
  const open = (e: Partial<Event>) => setEdit({ e, day: sel });
  const step = (d: number) => { const w = week + d; setWeek(w); setSel(ymd(addDays(monday(new Date()), w * 7 + dowIdx(new Date(Number(sel.slice(0, 4)), Number(sel.slice(5, 7)) - 1, Number(sel.slice(8))))))); };

  return (
    <Page title={`${MONTHS_LONG[sd.getMonth()]} ${sd.getDate()}`}
      actions={<>
        <IconBtn icon="back" label="Previous week" onPress={() => step(-1)} />
        <IconBtn icon="fwd" label="Next week" onPress={() => step(1)} />
        <AddBtn label="Add a plan" onPress={() => open({ date: sel, member: me || "all" })} />
      </>}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {[...Array(7)].map((_, i) => {
          const dd = addDays(base, i), key = ymd(dd), on = key === sel, isToday = key === k;
          const cols = [...new Set(eventsOn(events, key).map(e => colorOf(e.member)))].slice(0, 3);
          return (
            <Pressable key={key} onPress={() => setSel(key)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${DOW_LONG[i]} ${dd.getDate()}`}
              style={{ width: 40, alignItems: "center", gap: 4 }}>
              <T size={11} color={c.muted}>{DOW[i][0]}</T>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.ink : "transparent",
                borderWidth: isToday && !on ? 1.5 : 0, borderColor: c.sage }}>
                <T size={19} weight="bold" color={on ? c.bg : c.ink} style={{ lineHeight: 22 }}>{dd.getDate()}</T>
              </View>
              <View style={{ flexDirection: "row", gap: 2, height: 5 }}>{cols.map(x => <View key={x} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: tone.solid(x) }} />)}</View>
            </Pressable>
          );
        })}
      </View>

      {alld.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }}>{alld.map(e => {
        const x = colorOf(e.member);
        return (
          <Pressable key={e.id} onPress={() => open(e)} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderColor: tone.solid(x), borderRadius: 14,
            paddingVertical: 6, paddingLeft: 12, paddingRight: 8, backgroundColor: mix(tone.solid(x), c.surface, 18) }}>
            <View><Eyebrow><T size={10}>{e.endDate ? "Multi-day" : "All day"}</T></Eyebrow><T size={14} weight="semibold">{e.title}</T></View>
            <WhoFace id={e.member} members={lanes} size={22} />
          </Pressable>
        );
      })}</View> : null}

      <View style={{ flexDirection: "row", gap: 4, marginLeft: GUTTER, marginTop: 16, marginBottom: 10 }}>
        {lanes.map(m => <View key={m.id} style={{ flex: 1, alignItems: "center", gap: 3, minWidth: 0 }}><Face m={m} size={30} /><T size={11} weight="medium" numberOfLines={1}>{m.name}</T></View>)}
      </View>

      <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ height: (H1 - H0) * PX, marginTop: 6 }}>
        {[...Array(H1 - H0 + 1)].map((_, i) => (
          <View key={i} pointerEvents="none" style={{ position: "absolute", top: i * PX - 8, left: 0, right: 0, flexDirection: "row", alignItems: "center" }}>
            <T size={11} color={c.muted} style={{ width: 30, textAlign: "right" }}>{fmtT((H0 + i) * 60)}</T>
            <View style={{ position: "absolute", left: GUTTER, right: 0, top: 8, borderTopWidth: 1, borderTopColor: c.line }} />
          </View>
        ))}
        {width ? inGrid.map(e => {
          const top = Math.max(0, (e.start / 60 - H0) * PX) + 1, h = Math.max(24, ((Math.min(e.end, H1 * 60) - Math.max(e.start, H0 * 60)) / 60) * PX - 3);
          if (e.member === "all") return (
            <Pressable key={e.id} onPress={() => open(e)} accessibilityRole="button" style={{ position: "absolute", left: GUTTER, right: 0, top, height: h, zIndex: 2, borderRadius: 10, backgroundColor: c.sageBtn,
              flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6, paddingHorizontal: 10 }}>
              <T size={13} weight="semibold" color={c.onSage} numberOfLines={1} style={{ flex: 1 }}>{e.title} · everyone</T>
              <T size={13} weight="semibold" color={c.onSage}>{fmtT(e.start)}</T>
            </Pressable>
          );
          const li = Math.max(0, lanes.findIndex(m => m.id === e.member)), x = colorOf(e.member), cf = busy(e);
          return (
            <Pressable key={e.id} onPress={() => open(e)} accessibilityRole="button" style={{ position: "absolute", left: GUTTER + laneW * li, width: laneW - 4, top, height: h, borderRadius: 10,
              overflow: "hidden", paddingVertical: 5, paddingHorizontal: 7, borderLeftWidth: 3, borderColor: tone.solid(x), backgroundColor: mix(tone.solid(x), c.surface, 18) }}>
              <T size={12} weight="semibold" style={{ lineHeight: 14 }}>{e.title}</T>
              {h > 40 ? <T size={11} color={c.muted} style={{ marginTop: 2 }}>{fmtT(e.start)}{e.driver ? " · " + memberName(lanes, e.driver) : ""}</T> : null}
              {cf ? <T size={13} weight="bold" color={c.roseInk}>{memberName(lanes, e.driver)} is busy!</T> : null}
            </Pressable>
          );
        }) : null}
        {sel === k && nowMin() / 60 > H0 && nowMin() / 60 < H1 ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 32, right: 0, top: (nowMin() / 60 - H0) * PX - 4, flexDirection: "row", alignItems: "center", zIndex: 3 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.rose }} /><View style={{ flex: 1, height: 1.5, backgroundColor: c.rose }} />
          </View>
        ) : null}
      </View>

      {outside.length ? <View style={{ gap: 6, marginTop: 12 }}><Eyebrow>Outside these hours</Eyebrow>{outside.map(e => (
        <Pressable key={e.id} onPress={() => open(e)} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 14,
          backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }}>
          <T size={12.5} color={c.muted}>{fmtT(e.start)}</T><T size={14.5} style={{ flex: 1 }}>{e.title}</T><WhoFace id={e.member} members={lanes} size={24} />
        </Pressable>
      ))}</View> : null}
      {evs.length ? null : <HandNote>nothing planned. Tap + to add</HandNote>}

      <EventSheet value={edit?.e || null} day={edit?.day} members={lanes} onClose={() => setEdit(null)}
        onSave={v => { const { id, ...d } = v; save(fam.set("events", id || null, { ...(id ? fam.get("events", id) : {}), ...d })); setEdit(null); }}
        onDelete={v => { const was = fam.get<Event>("events", v.id!); save(fam.remove("events", v.id!)); setEdit(null); if (was) toast({ text: "Plan deleted", undo: () => save(fam.set("events", was.id, was)) }); }}
        onSkip={(v, d) => { save(fam.merge("events", v.id!, { skip: { [d]: true } })); setEdit(null); toast({ text: "Removed for that day", undo: () => save(fam.merge("events", v.id!, { skip: { [d]: null } })) }); }} />
    </Page>
  );
}
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
