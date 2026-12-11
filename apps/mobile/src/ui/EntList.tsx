import { useState } from "react";
import { View } from "react-native";
import { useCol } from "@/lib/store";
import type { Col } from "@/lib/types";
import { T } from "./kit";
import { Screen } from "./Screen";
import { EntSheet, type EntEdit } from "./EntSheet";
import { AddBtn, Empty, PRow, PRows, SecHead } from "./web";

// A grouped list of one simple record type, with add and edit, drawn like the web app: a title with a round +,
// each group under a small heading, rows on a paper card. Used by Documents, Contacts and Countdowns.
export function EntList<R extends { id: string }>({ title, kind, col, empty, add, groups, row, filter, intro }: {
  title: string; kind: string; col: Col; add: string;
  empty: { title: string; body: string };
  groups: (list: R[]) => { title: string; right?: string; items: R[] }[];
  row: (r: R) => { title: string; extra?: string; sub?: string; right?: React.ReactNode; left?: React.ReactNode; onPress?: () => void };
  filter?: (r: R) => boolean;
  intro?: string;
}) {
  const list = useCol<R>(col).filter(r => (filter ? filter(r) : true));
  const [edit, setEdit] = useState<EntEdit>(null);
  const gs = groups(list).filter(g => g.items.length);
  return (
    <Screen title={title} actions={<AddBtn label={add} onPress={() => setEdit({ kind })} />}>
      {intro ? <T size={14.5} muted style={{ marginTop: -4, marginBottom: 14, lineHeight: 21 }}>{intro}</T> : null}
      {list.length === 0 ? <View style={{ marginTop: 6 }}><Empty hand={empty.title} body={empty.body} /></View>
        : gs.map((g, i) => (
          <View key={g.title}>
            {gs.length > 1 || g.title ? <SecHead label={g.title} /> : i ? <View style={{ height: 12 }} /> : null}
            <PRows>{g.items.map(r => { const p = row(r); return <PRow key={r.id} {...p} onPress={p.onPress || (() => setEdit({ kind, rec: r }))} />; })}</PRows>
          </View>
        ))}
      <EntSheet value={edit} onClose={() => setEdit(null)} />
    </Screen>
  );
}
