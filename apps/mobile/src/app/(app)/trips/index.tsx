// Trips: a card per trip with when it starts and how much is packed (the web app's Trips).
import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { useCol } from "@/lib/store";
import { dayDiff, todayKey } from "@/lib/dates";
import { fmtDay, rel } from "@/lib/today";
import type { Trip } from "@/lib/types";
import { Page, T } from "@/ui/kit";
import { EntSheet, type EntEdit } from "@/ui/EntSheet";
import { useColors } from "@/ui/theme";
import { AddBtn, Empty, Meter, Paper, SecHead, Tag } from "@/ui/web";

const tripDates = (t: Trip) => (t.start ? fmtDay(t.start) + (t.end && t.end !== t.start ? " – " + fmtDay(t.end) : "") : "");

export default function Trips() {
  const trips = useCol<Trip>("trips").filter(t => t.name).sort((a, b) => String(a.start || "9").localeCompare(String(b.start || "9")));
  const [edit, setEdit] = useState<EntEdit>(null);
  const k = todayKey();
  const up = trips.filter(t => !t.end || t.end >= k), past = trips.filter(t => t.end && t.end < k).reverse();
  return (
    <Page title="Trips" actions={<AddBtn label="Plan a trip" onPress={() => setEdit({ kind: "trip" })} />}>
      <View style={{ gap: 12 }}>{up.length ? up.map(t => <Card key={t.id} t={t} k={k} />) : <Empty hand="no trips planned" body="Plan one to get a shared packing list, a day-by-day plan and pet-care notes." />}</View>
      {past.length ? <><SecHead label="Past trips" /><View style={{ gap: 10 }}>{past.map(t => <Card key={t.id} t={t} k={k} />)}</View></> : null}
      <EntSheet value={edit} onClose={() => setEdit(null)} />
    </Page>
  );
}

function Card({ t, k }: { t: Trip; k: string }) {
  const c = useColors(), pk = t.packing || [], done = pk.filter(x => x.packed).length, n = t.start ? dayDiff(k, t.start) : null;
  return (
    <Pressable onPress={() => router.push({ pathname: "/trips/[id]", params: { id: t.id } })} accessibilityRole="button">
      <Paper style={{ padding: 18, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <T size={24} weight="bold" style={{ flexShrink: 1 }}>{t.name}</T>
          {n != null && n > 0 ? <Tag>{rel(n)}</Tag> : n != null && (t.end || "") >= k ? <Tag tone="sand">happening now</Tag> : null}
        </View>
        <T size={12.5} color={c.muted}>{[t.where, tripDates(t)].filter(Boolean).join(" · ")}</T>
        {pk.length ? <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ flex: 1 }}><Meter pct={(done / pk.length) * 100} /></View><T size={12.5} color={c.muted}>{done}/{pk.length} packed</T></View> : null}
      </Paper>
    </Pressable>
  );
}
