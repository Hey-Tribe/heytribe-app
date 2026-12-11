// Health: one person at a time. Allergies up top, today's medicine with a "given by" log, what's coming up and
// the history of checkups, vaccines and dentist visits (the web app's Health screen).
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useCol, useFamily } from "@/lib/store";
import { useSession } from "@/lib/session";
import { dayDiff, nowMin, todayKey } from "@/lib/dates";
import { fromHHMM } from "@/lib/entities";
import { memberName, sortMembers } from "@/lib/family";
import { fmtDay, fmtT, medActive } from "@/lib/today";
import type { Health as Rec, Med, Member } from "@/lib/types";
import { T } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { Ico } from "@/ui/art";
import { EntSheet, type EntEdit } from "@/ui/EntSheet";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";
import { AddBtn, Empty, IconBox, Paper, PersonChips, PRow, PRows, SecHead, Tag, useTone } from "@/ui/web";

const RKIND: Record<string, [string, string, string]> = { checkup: ["heart", "blue", "Checkup"], vaccine: ["shield", "sage", "Vaccine"], dentist: ["smile", "sand", "Dentist"], allergy: ["bell", "rose", "Allergy"], other: ["note", "olive", "Note"] };

export default function Health() {
  const fam = useFamily(), save = useSave(), c = useColors(), tone = useTone();
  const { me } = useSession();
  const members = sortMembers(useCol<Member>("members"));
  const meds = useCol<Med>("meds").filter(m => m.name);
  const recs = useCol<Rec>("health").filter(r => r.title);
  const [pick, setPick] = useState<string | null>(null);
  const [edit, setEdit] = useState<EntEdit>(null);
  const who = (members.find(m => m.id === pick) || members.find(m => m.style === "kid") || members.find(m => m.id === me) || members[0])?.id;
  const k = todayKey(), now = nowMin();
  const active = meds.filter(m => m.member === who && medActive(m, k)), finished = meds.filter(m => m.member === who && !medActive(m, k));
  const mine = recs.filter(r => r.member === who);
  const allergies = mine.filter(r => r.kind === "allergy");
  const upcoming = mine.filter(r => r.next && r.next >= k).sort((a, b) => a.next!.localeCompare(b.next!));
  const hist = mine.filter(r => r.kind !== "allergy").sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const recRow = (r: Rec) => {
    const kd = RKIND[r.kind || "other"] || RKIND.other, n = r.next ? dayDiff(k, r.next) : null;
    return <PRow key={r.id} title={r.title} onPress={() => setEdit({ kind: "record", rec: r })} left={<IconBox icon={kd[0]} tone={kd[1]} size={38} />}
      sub={[kd[2], r.date ? fmtDay(r.date) : "", r.note].filter(Boolean).join(" · ")}
      right={n != null && n >= 0 ? <Tag tone={n <= 14 ? "blue" : "muted"}>{n === 0 ? "today" : "next " + fmtDay(r.next!)}</Tag> : null} />;
  };

  return (
    <Screen title="Health" actions={<AddBtn label="Add a health record" onPress={() => setEdit({ kind: "record", preset: { member: who } })} />}>
      <PersonChips list={members} sel={who} onPick={setPick} style={{ marginTop: 0 }} />
      {allergies.length ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 14, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: tone.bg("rose") }}>
          <Ico n="bell" s={18} color={c.roseInk} /><T weight="semibold" color={c.roseInk}>Allergies:</T>
          {allergies.map(a => <Pressable key={a.id} onPress={() => setEdit({ kind: "record", rec: a })} style={{ borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9, backgroundColor: c.surface }}><T size={11.5} weight="semibold" color={c.roseInk}>{a.title}</T></Pressable>)}
        </View>
      ) : null}

      <SecHead label="Medicine today" action="Add medicine" onAction={() => setEdit({ kind: "med", preset: { member: who } })} />
      <View style={{ gap: 10 }}>{active.length ? active.map(m => (
        <Paper key={m.id} style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Pressable onPress={() => setEdit({ kind: "med", rec: m })} style={{ flex: 1 }} accessibilityRole="button">
              <T size={16} weight="semibold">{m.name}</T>
              <T size={12.5} muted>{[m.dose, m.until ? "until " + fmtDay(m.until) : "", m.note].filter(Boolean).join(" · ")}</T>
            </Pressable>
            <IconBox icon="pill" tone="blue" size={38} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            {(m.times || []).map(t => {
              const g = m.log?.[k]?.[t], tm = fromHHMM(t), late = !g && tm < now;
              return (
                <Pressable key={t} onPress={() => save(fam.merge("meds", m.id, { log: { [k]: { [t]: g ? null : { at: Date.now(), by: me || undefined } } } }))} accessibilityRole="button" accessibilityState={{ selected: !!g }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1.5, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14, minHeight: 36,
                    borderColor: g ? c.ink : late ? c.rose : c.line, backgroundColor: g ? c.ink : c.surface }}>
                  {g ? <Ico n="tick" s={12} sw={3.2} color={c.bg} /> : null}
                  <T size={14} weight="medium" color={g ? c.bg : late ? c.roseInk : c.ink}>{fmtT(tm)} · {g ? memberName(members, g.by) : "Give"}</T>
                </Pressable>
              );
            })}
          </View>
        </Paper>
      )) : <Empty hand="" body={`No medicine scheduled for ${memberName(members, who)}. Add one to get reminders and a “given by” log.`} />}</View>

      {upcoming.length ? <><SecHead label="Coming up" /><PRows>{upcoming.map(recRow)}</PRows></> : null}
      <SecHead label="History" />
      <PRows>{hist.length ? hist.map(recRow) : <T size={14} muted style={{ paddingVertical: 14 }}>Checkups, vaccines and dentist visits will show here.</T>}</PRows>
      {finished.length ? <T size={12.5} muted style={{ marginTop: 14 }}>Finished medicine: {finished.map((m, i) => <T key={m.id} size={12.5} muted>{i ? ", " : ""}<T size={12.5} muted style={{ textDecorationLine: "underline" }} onPress={() => setEdit({ kind: "med", rec: m })}>{m.name}</T></T>)}</T> : null}
      <EntSheet value={edit} onClose={() => setEdit(null)} />
    </Screen>
  );
}
