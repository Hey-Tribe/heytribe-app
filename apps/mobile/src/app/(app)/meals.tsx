import { useState } from "react";
import { Pressable, Switch, View } from "react-native";
import { useCol, useFamily } from "@/lib/store";
import { useSession } from "@/lib/session";
import { addDays, DOW, MONTHS, relDay, todayKey } from "@/lib/dates";
import { monday, weekDays } from "@/lib/family";
import type { Item, Meal } from "@/lib/types";
import { Button, Field, Page, Sheet, T, useToast } from "@/ui/kit";
import { Mark } from "@/ui/art";
import { Eyebrow, IconBtn } from "@/ui/web";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";
import { sectionFor } from "@/lib/grocery";
import { usePremium } from "@/lib/premium";
import { router } from "expo-router";


// Dinner for each night. Ingredients can go straight onto the Groceries list.
export default function Meals() {
  const fam = useFamily(), save = useSave(), toast = useToast(), c = useColors();
  const { me } = useSession();
  const meals = useCol<Meal>("meals");
  const items = useCol<Item>("items");
  const [wk, setWk] = useState(0);
  const [day, setDay] = useState<string | null>(null);
  const [dish, setDish] = useState(""), [ing, setIng] = useState(""), [addIng, setAddIng] = useState(false);
  const k = todayKey();
  const { limited } = usePremium();
  const base = addDays(monday(), wk * 7), end = addDays(base, 6);
  const days = weekDays(base);
  const get = (d: string) => meals.find(m => m.id === d);

  const openDay = (d: string) => { const m = get(d); setDay(d); setDish(m?.dish || ""); setIng(m?.ingredients || ""); setAddIng(false); };
  const submit = async () => {
    if (!day) return;
    const d = dish.trim(), i = ing.trim();
    if (d || i) save(fam.set("meals", day, { dish: d, ingredients: i })); else save(fam.remove("meals", day));
    if (addIng && i) {
      const parts = i.split(/[,\n]+/).map(s => s.trim()).filter(Boolean).slice(0, 30);
      const have = new Set(items.filter(x => !x.checked && (x.list || "Groceries") === "Groceries").map(x => x.text.toLowerCase()));
      const add = parts.filter(p => !have.has(p.toLowerCase()));
      for (const p of add) save(fam.set("items", null, { text: p, list: "Groceries", section: sectionFor(p), by: me || undefined, checked: false, at: Date.now() }));
      toast({ text: add.length ? `Added ${add.length} to Groceries` : "Already on the list" });
    }
    setDay(null);
  };

  return (
    <Page title="Dinner menu" actions={<>
      <IconBtn icon="back" label="Previous week" onPress={() => setWk(wk - 1)} />
      <IconBtn icon="fwd" label="Next week" onPress={() => { if (wk >= 0 && limited) { toast({ text: "Planning ahead is a Premium extra." }); router.push("/premium"); return; } setWk(wk + 1); }} />
    </>}>
      <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 20, paddingTop: 22, paddingHorizontal: 22, paddingBottom: 14 }}>
        <View pointerEvents="none" style={{ position: "absolute", top: 7, left: 7, right: 7, bottom: 7, borderWidth: 1, borderColor: c.line, borderRadius: 15 }} />
        <View style={{ alignItems: "center" }}>
          <Mark w={26} />
          <Eyebrow style={{ marginTop: 10 }}>{MONTHS[base.getMonth()]} {base.getDate()} – {MONTHS[end.getMonth()]} {end.getDate()}</Eyebrow>
          <T size={24} weight="bold" center style={{ marginTop: 4 }}>This week&apos;s dinners</T>
        </View>
        <View style={{ marginTop: 12 }}>
          {days.map((d, i) => {
            const m = get(d), today = d === k;
            return (
              <Pressable key={d} onPress={() => openDay(d)} accessibilityRole="button" accessibilityLabel={`${DOW[i]}: ${m?.dish || "add a dinner"}`}
                style={[{ flexDirection: "row", alignItems: "flex-end", gap: 10, paddingVertical: 9 }, today && { backgroundColor: c.sageSoft, marginHorizontal: -12, paddingHorizontal: 12, borderRadius: 12 }]}>
                <View style={{ width: 34 }}><Eyebrow><T size={11} weight="semibold" color={today ? c.sageInk : c.muted}>{DOW[i]}</T></Eyebrow></View>
                <T size={19} weight="bold" numberOfLines={1} color={m?.dish ? c.ink : c.faint} style={{ flexShrink: 1 }}>{m?.dish || "Add a dinner"}</T>
                <View style={{ flex: 1, minWidth: 10, borderBottomWidth: 1.5, borderStyle: "dotted", borderColor: c.faint, marginBottom: 5 }} />
                <T size={12.5} muted style={{ fontVariant: ["tabular-nums"] }}>{Number(d.slice(8))}</T>
              </Pressable>
            );
          })}
        </View>
      </View>
      <T size={15} weight="semibold" muted style={{ marginTop: 14, marginLeft: 8 }}>{days.filter(d => get(d)?.dish).length === 7 ? "Every night is covered" : days.filter(d => get(d)?.dish).length ? `${7 - days.filter(d => get(d)?.dish).length} ${7 - days.filter(d => get(d)?.dish).length === 1 ? "night" : "nights"} still open` : "Tap a night to plan dinner"}</T>
      <Sheet open={!!day} onClose={() => setDay(null)} title={day ? `Dinner · ${relDay(day)}` : ""}>
        <Field label="What's for dinner" placeholder="Tacos" value={dish} onChangeText={setDish} maxLength={60} />
        <Field label="Ingredients (comma separated)" placeholder="tortillas, ground beef, salsa, cheese" value={ing} onChangeText={setIng} multiline />
        {ing.trim() && !limited ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <T weight="medium">Add ingredients to Groceries</T>
          <Switch value={addIng} onValueChange={setAddIng} trackColor={{ true: c.sageBtn }} accessibilityLabel="Add ingredients to Groceries" />
        </View> : null}
        <Button label="Save" onPress={submit} />
        {day && get(day) ? <Button label="Clear this night" kind="quiet" onPress={() => { save(fam.remove("meals", day)); setDay(null); }} /> : null}
      </Sheet>
    </Page>
  );
}
