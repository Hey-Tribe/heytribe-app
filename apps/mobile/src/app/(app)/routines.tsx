// Routines: step-by-step checklists for one person at a time (the web app's Routines). Ticks start fresh each day.
import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useCol, useFamily } from "@/lib/store";
import { todayKey } from "@/lib/dates";
import { fromHHMM } from "@/lib/entities";
import { sortMembers } from "@/lib/family";
import { fmtT } from "@/lib/today";
import type { Member, Routine } from "@/lib/types";
import { Page, T } from "@/ui/kit";
import { EntSheet, type EntEdit } from "@/ui/EntSheet";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";
import { AddBtn, Box, Empty, GhostBtn, Meter, Paper, PersonChips } from "@/ui/web";

export default function Routines() {
  const fam = useFamily(), save = useSave(), c = useColors();
  const all = useCol<Routine>("routines").filter(r => r.name);
  const members = sortMembers(useCol<Member>("members"));
  const pool = members.filter(m => m.style !== "baby" || all.some(r => r.member === m.id));
  const [pick, setPick] = useState<string | null>(null);
  const [edit, setEdit] = useState<EntEdit>(null);
  const who = pool.find(m => m.id === pick) || pool.find(m => m.style === "kid") || pool[0];
  const k = todayKey();
  const list = all.filter(r => r.member === who?.id).sort((a, b) => fromHHMM(a.time || "") - fromHHMM(b.time || ""));
  return (
    <Page title="Routines" actions={<AddBtn label="Add a routine" onPress={() => setEdit({ kind: "routine", preset: { member: who?.id } })} />}>
      <PersonChips list={pool} sel={who?.id} onPick={setPick} style={{ marginTop: 0 }} />
      <View style={{ gap: 12, marginTop: 16 }}>
        {list.length ? list.map(r => {
          const steps = r.steps || [], done = r.done?.[k] || {}, n = steps.filter(s => done[s.id]).length, all = n === steps.length && steps.length > 0;
          return (
            <Paper key={r.id} style={{ paddingVertical: 16, paddingHorizontal: 18 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <Pressable onPress={() => setEdit({ kind: "routine", rec: r })} accessibilityRole="button" style={{ flex: 1 }}>
                  <T size={22} weight="bold">{r.name}</T>
                  <T size={12.5} color={c.muted}>{r.time ? "Starts " + fmtT(fromHHMM(r.time)) + " · " : ""}tap to edit</T>
                </Pressable>
                <View style={{ borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9, backgroundColor: all ? c.sageSoft : c.line }}><T size={11.5} weight="semibold" color={all ? c.sageInk : c.muted}>{n}/{steps.length}</T></View>
              </View>
              <View style={{ marginTop: 10, marginBottom: 4 }}><Meter pct={steps.length ? (n / steps.length) * 100 : 0} /></View>
              {steps.map((s, i) => (
                <Pressable key={s.id} onPress={() => { Haptics.selectionAsync(); save(fam.merge("routines", r.id, { done: { [k]: { [s.id]: !done[s.id] } } })); }}
                  accessibilityRole="checkbox" accessibilityState={{ checked: !!done[s.id] }} accessibilityLabel={s.text}
                  style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, minHeight: 50, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                  <Box on={!!done[s.id]} />
                  <T size={16} strike={!!done[s.id]} color={done[s.id] ? c.muted : c.ink} style={{ flex: 1 }}>{s.text}</T>
                </Pressable>
              ))}
              {all ? <T size={15} weight="semibold" color={c.sageInk} style={{ marginTop: 8 }}>All done, nice work!</T> : null}
            </Paper>
          );
        }) : <Empty hand="no routines yet" body="Add a morning or bedtime checklist. Kids can tick steps off in Kid view." />}
      </View>
      {who?.style === "kid" ? <GhostBtn icon="smile" label={`Open ${who.name}'s kid view`} onPress={() => router.push(`/kid/${who.id}`)} style={{ marginTop: 14 }} /> : null}
      <EntSheet value={edit} onClose={() => setEdit(null)} />
    </Page>
  );
}
