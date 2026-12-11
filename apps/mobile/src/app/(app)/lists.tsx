import { useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useCol, useFamily } from "@/lib/store";
import { useSession } from "@/lib/session";
import type { Item, Member } from "@/lib/types";
import { Button, Field, Page, Pills, Sheet, T, useToast } from "@/ui/kit";
import { Face, Faces, Ico } from "@/ui/art";
import { useSave } from "@/ui/useSave";
import { ORDER, sectionFor } from "@/lib/grocery";
import { font, useColors } from "@/ui/theme";

const DEFAULT = "Groceries";

export default function Lists() {
  const fam = useFamily(), save = useSave(), toast = useToast(), c = useColors();
  const { me } = useSession();
  const items = useCol<Item>("items").filter(i => i.text);
  const members = useCol<Member>("members");
  const [extra, setExtra] = useState<string[]>([]);
  const names = [...new Set([DEFAULT, "Costco", "Pharmacy", ...items.map(i => i.list || DEFAULT), ...extra])];
  const [list, setList] = useState(DEFAULT);
  const [text, setText] = useState("");
  const [edit, setEdit] = useState<Item | null>(null);
  const [newList, setNewList] = useState<string | null>(null);
  const cur = names.includes(list) ? list : DEFAULT;
  const mine = items.filter(i => (i.list || DEFAULT) === cur);
  const groups = ORDER.map(s => [s, mine.filter(i => (i.section || sectionFor(i.text)) === s)
    .sort((a, b) => Number(!!a.checked) - Number(!!b.checked) || (a.at || 0) - (b.at || 0))] as const).filter(([, a]) => a.length);
  const checked = mine.filter(i => i.checked);

  const add = () => {
    const t = text.trim().slice(0, 80);
    if (!t) return;
    setText("");
    save(fam.set("items", null, { text: t, list: cur, section: sectionFor(t), by: me || undefined, checked: false, at: Date.now() }));
  };
  const clear = () => {
    const gone = checked.slice();
    gone.forEach(i => save(fam.remove("items", i.id)));
    toast({ text: `Cleared ${gone.length} ${gone.length === 1 ? "item" : "items"}`, undo: () => gone.forEach(i => save(fam.set("items", i.id, i))) });
  };

  const contributors = [...new Set(mine.map(i => i.by).filter(Boolean))].map(id => members.find(m => m.id === id)).filter(Boolean).slice(0, 4) as Member[];

  // the web app's notepad: tabs for each list, ruled lines, aisles in handwriting-size headings, tap to tick
  return (
    <Page title="The list" actions={contributors.length ? <Faces list={contributors} size={30} /> : undefined}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: "flex-end", gap: 4 }}>
        {[...names, "+"].map(n => {
          const on = n === cur, open = items.filter(i => (i.list || DEFAULT) === n && !i.checked).length;
          return (
            <Pressable key={n} onPress={() => (n === "+" ? setNewList("") : setList(n))} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={n === "+" ? "New list" : n}
              style={[{ backgroundColor: c.sageSoft, borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingVertical: 7, paddingHorizontal: 14, flexDirection: "row", gap: 4, alignItems: "center" },
                on && { backgroundColor: c.surface, borderWidth: 1, borderBottomWidth: 0, borderColor: c.line, paddingVertical: 9, paddingHorizontal: 16, marginBottom: -1, zIndex: 1 }]}>
              <T size={13} weight={on ? "semibold" : "regular"} color={on ? c.ink : c.muted}>{n}</T>{open && n !== "+" ? <T size={12.5} color={c.muted}>{open}</T> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderTopRightRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 18,
        paddingLeft: 46, paddingRight: 16, paddingBottom: 10, overflow: "hidden" }}>
        <View pointerEvents="none" style={{ position: "absolute", left: 32, top: 0, bottom: 0, width: 1.5, backgroundColor: c.rose, opacity: 0.5 }} />
        <View style={{ height: 46, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={add} submitBehavior="submit" returnKeyType="done" maxLength={80}
            placeholder={`Add to ${cur}…`} placeholderTextColor={c.muted} accessibilityLabel={`Add an item to ${cur}`}
            style={{ flex: 1, minHeight: 44, fontFamily: font.regular, fontSize: 16, color: c.ink }} />
          <Pressable onPress={add} accessibilityRole="button" accessibilityLabel="Add item" hitSlop={8}><Ico n="plus" s={22} sw={2.2} color={c.sageInk} /></Pressable>
        </View>
        {mine.length === 0 ? <>
          <Line><T size={15} weight="bold" color={c.faint}>All clear</T></Line>
          <Line><T size={12.5} muted>Type above to add the first thing.</T></Line>
        </> : groups.map(([sec, arr]) => (
          <View key={sec}>
            <Line><T size={15} weight="bold" color={c.sageInk}>{sec}</T></Line>
            {arr.map(i => (
              <Pressable key={i.id} onPress={() => { Haptics.selectionAsync(); save(fam.merge("items", i.id, { checked: !i.checked })); }} onLongPress={() => setEdit(i)}
                accessibilityRole="checkbox" accessibilityState={{ checked: !!i.checked }} accessibilityHint="Press and hold to edit">
                <Line>
                  <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 1.8, borderColor: i.checked ? c.sage : c.faint, backgroundColor: i.checked ? c.sage : "transparent", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                    {i.checked ? <Ico n="tick" s={12} sw={3.2} color={c.onSage} /> : null}
                  </View>
                  <T size={16} numberOfLines={1} strike={!!i.checked} color={i.checked ? c.muted : c.ink} style={{ flex: 1 }}>{i.text}</T>
                  <Face m={members.find(m => m.id === i.by)} size={24} />
                </Line>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
      {checked.length ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
          <T size={12.5} muted>{checked.length} checked off</T>
          <Pressable onPress={clear} accessibilityRole="button" style={{ borderWidth: 1.5, borderColor: c.line, borderRadius: 999, minHeight: 40, paddingHorizontal: 18, justifyContent: "center", backgroundColor: c.surface }}><T size={14} weight="semibold">Clear checked</T></Pressable>
        </View>
      ) : null}

      <ItemSheet item={edit} names={names} onClose={() => setEdit(null)}
        onSave={(i, t, l) => { save(fam.merge("items", i.id, { text: t, list: l, section: sectionFor(t) })); setEdit(null); }}
        onDelete={i => { save(fam.remove("items", i.id)); setEdit(null); toast({ text: "Item removed", undo: () => save(fam.set("items", i.id, i)) }); }} />
      <Sheet open={newList !== null} onClose={() => setNewList(null)} title="New list">
        <Field label="List name" placeholder="Hardware store" value={newList || ""} onChangeText={setNewList} autoFocus maxLength={30} />
        <T size={14} muted>The list appears for everyone once something is on it.</T>
        <Button label="Make list" onPress={() => { const n = (newList || "").trim(); if (!n) return; setExtra(e => [...e, n]); setList(n); setNewList(null); }} />
      </Sheet>
    </Page>
  );
}

function Line({ children }: { children: React.ReactNode }) {
  const c = useColors();
  return <View style={{ height: 38, borderBottomWidth: 1, borderBottomColor: c.line, flexDirection: "row", alignItems: "center" }}>{children}</View>;
}

function ItemSheet({ item, names, onClose, onSave, onDelete }: {
  item: Item | null; names: string[]; onClose: () => void; onSave: (i: Item, text: string, list: string) => void; onDelete: (i: Item) => void;
}) {
  const [text, setText] = useState(""), [list, setList] = useState(DEFAULT);
  const [seen, setSeen] = useState<Item | null>(null);
  if (item !== seen) { setSeen(item); setText(item?.text || ""); setList(item?.list || DEFAULT); }
  return (
    <Sheet open={!!item} onClose={onClose} title="Edit item">
      <Field label="Item" value={text} onChangeText={setText} maxLength={80} />
      <View style={{ gap: 6 }}>
        <T size={13} weight="medium" muted>On the list</T>
        <Pills<string> items={names.map(n => ({ key: n, label: n }))} value={list} onChange={setList} />
      </View>
      <Button label="Save" onPress={() => item && text.trim() && onSave(item, text.trim(), list)} />
      <Button label="Remove item" kind="quiet" onPress={() => item && onDelete(item)} />
    </Sheet>
  );
}
