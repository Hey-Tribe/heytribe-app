import { useState } from "react";
import { Pressable, View } from "react-native";
import { useCol, useFamily } from "@/lib/store";
import { dayDiff, DOW, dowIdx, todayKey, ymd } from "@/lib/dates";
import { fmtDayW, rel } from "@/lib/today";
import { memberName, monday, sortMembers } from "@/lib/family";
import type { Contact, Member, School as SchoolRec } from "@/lib/types";
import { Button, Field, Sheet, T } from "@/ui/kit";
import { Box, Eyebrow, PersonChips, PhoneCopy, PRow, PRows, SecHead, Tag } from "@/ui/web";
import { Screen } from "@/ui/Screen";
import { EntSheet, type EntEdit } from "@/ui/EntSheet";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export default function School() {
  const fam = useFamily(), save = useSave(), c = useColors();
  const members = sortMembers(useCol<Member>("members"));
  const all = useCol<SchoolRec>("school");
  const contacts = useCol<Contact>("contacts");
  const pool = members.some(m => m.style === "kid") ? members.filter(m => m.style === "kid") : members;
  const [pick, setPick] = useState<string | null>(null);
  const who = pool.find(m => m.id === pick) || pool[0];
  const [edit, setEdit] = useState<EntEdit>(null);
  const [lunchOpen, setLunchOpen] = useState(false);
  const [lunch, setLunch] = useState<Record<string, string>>({});
  const k = todayKey(), wk = ymd(monday()), tIdx = dowIdx(new Date());
  const slips = all.filter(x => x.kind === "slip" && x.title && (x.member === who?.id || x.member === "all"))
    .sort((a, b) => Number(!!a.done) - Number(!!b.done) || String(a.due || "9").localeCompare(String(b.due || "9")));
  const week = all.find(x => x.id === "lunch-" + wk)?.days || {};
  const cons = contacts.filter(x => x.name && x.role === "school" && (!x.member || x.member === "all" || x.member === who?.id));

  return (
    <Screen title="School">
      <PersonChips list={pool} sel={who?.id} onPick={setPick} style={{ marginTop: 0 }} />
      <SecHead label="Forms and slips" action="Add a form" onAction={() => setEdit({ kind: "slip", preset: { member: who?.id } })} />
      <PRows>{slips.length ? slips.map(x => {
        const n = x.due ? dayDiff(k, x.due) : null;
        return <PRow key={x.id} title={x.title!} strike={!!x.done} onPress={() => setEdit({ kind: "slip", rec: x })}
          sub={x.done ? "Signed and returned" : x.due ? "Due " + fmtDayW(x.due) : undefined}
          left={<Pressable onPress={() => save(fam.merge("school", x.id, { done: !x.done }))} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: !!x.done }} accessibilityLabel="Signed and returned"><Box on={!!x.done} /></Pressable>}
          right={!x.done && n != null ? <Tag tone={n < 0 ? "warn" : n <= 2 ? "sand" : "muted"}>{n < 0 ? "late" : rel(n)}</Tag> : null} />;
      }) : <T size={14} muted style={{ paddingVertical: 14 }}>Permission slips, picture day, book orders. Add them so nothing is missed.</T>}</PRows>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, marginBottom: 10 }}>
        <Eyebrow>Lunch this week</Eyebrow>
        <T size={13} weight="semibold" color={c.sageInk} onPress={() => { setLunch(Object.fromEntries(Object.entries(week).map(([i, v]) => [i, String(v)]))); setLunchOpen(true); }}>Edit</T>
      </View>
      <PRows>{[0, 1, 2, 3, 4].map(i => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}>
          <View style={{ width: 40 }}><Eyebrow><T size={11} weight="semibold" color={i === tIdx ? c.sageInk : c.muted}>{DOW[i]}</T></Eyebrow></View>
          <T size={15.5} weight={i === tIdx ? "semibold" : "regular"} style={{ flex: 1 }}>{week[i] || "—"}</T>
        </View>
      ))}</PRows>
      <SecHead label="Teachers and school contacts" action="Add" onAction={() => setEdit({ kind: "contact", preset: { role: "school", member: who?.id } })} />
      <PRows>{cons.length ? cons.map(x => <PRow key={x.id} title={x.name} onPress={() => setEdit({ kind: "contact", rec: x })}
        sub={[x.member && x.member !== "all" ? memberName(members, x.member) : "", x.note].filter(Boolean).join(" · ") || undefined}
        right={x.phone ? <PhoneCopy phone={x.phone} name={x.name} /> : null} />) : <T size={14} muted style={{ paddingVertical: 14 }}>Add the teacher, the front office and the bus line.</T>}</PRows>
      <EntSheet value={edit} onClose={() => setEdit(null)} />
      <Sheet open={lunchOpen} onClose={() => setLunchOpen(false)} title="Lunch this week">
        {DAYS.map((d, i) => <Field key={d} label={d} value={lunch[i] || ""} onChangeText={t => setLunch(o => ({ ...o, [i]: t }))} placeholder="Pizza day" maxLength={60} />)}
        <Button label="Save" onPress={() => {
          const out: Record<string, string> = {}; Object.entries(lunch).forEach(([i, v]) => { if (v.trim()) out[i] = v.trim(); });
          save(fam.set("school", "lunch-" + wk, { kind: "lunch", week: wk, days: out })); setLunchOpen(false);
        }} />
      </Sheet>
    </Screen>
  );
}
