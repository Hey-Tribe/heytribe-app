// Home & bills: what the household costs each month, bills to pay, upkeep to remember and subscriptions
// (the web app's Home screen).
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useCol, useFamily } from "@/lib/store";
import { fromYmd, todayKey } from "@/lib/dates";
import { billState, fmtDay, fmtDayW, money, subNext, upkeepNext } from "@/lib/today";
import type { Home as HomeRec } from "@/lib/types";
import { T, useToast } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { Ico } from "@/ui/art";
import { EntSheet, type EntEdit } from "@/ui/EntSheet";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";
import { Eyebrow, PRow, PRows, SecHead, Tag } from "@/ui/web";

const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function Home() {
  const fam = useFamily(), save = useSave(), toast = useToast(), c = useColors();
  const all = useCol<HomeRec>("home").filter(x => x.name);
  const [edit, setEdit] = useState<EntEdit>(null);
  const k = todayKey();
  const bills = all.filter(x => x.kind === "bill").map(b => ({ b, s: billState(b) })).sort((a, z) => Number(a.s.paid) - Number(z.s.paid) || a.s.days - z.s.days);
  const ups = all.filter(x => x.kind === "upkeep").map(u => ({ u, n: upkeepNext(u) })).sort((a, z) => a.n.days - z.n.days);
  const subs = all.filter(x => x.kind === "sub").map(s => ({ s, n: subNext(s) })).sort((a, z) => (a.n ? a.n.days : 999) - (z.n ? z.n.days : 999));
  const monthly = bills.reduce((t, x) => t + (Number(x.b.amount) || 0), 0) + subs.reduce((t, x) => t + (x.s.cycle === "yearly" ? (Number(x.s.amount) || 0) / 12 : Number(x.s.amount) || 0), 0);
  const left = bills.filter(x => !x.s.paid && !x.b.autopay).reduce((t, x) => t + (Number(x.b.amount) || 0), 0);
  const pay = (b: HomeRec, mk: string, paid: boolean) => {
    save(fam.merge("home", b.id, { paid: { [mk]: !paid } }));
    if (!paid) toast({ text: "Marked paid", undo: () => save(fam.merge("home", b.id, { paid: { [mk]: false } })) });
  };

  return (
    <Screen title="Home & bills">
      <View style={{ paddingVertical: 18, paddingHorizontal: 20, borderRadius: 20, backgroundColor: c.sageSoft }}>
        <Eyebrow>Every month</Eyebrow>
        <T size={40} weight="bold" style={{ lineHeight: 46, marginTop: 4, fontVariant: ["tabular-nums"] }}>{money(Math.round(monthly))}</T>
        <T size={14} muted>in bills and subscriptions{left ? <> · <T size={14} weight="bold">{money(left)}</T> still to pay this month</> : null}</T>
      </View>

      <SecHead label="Bills" action="Add a bill" onAction={() => setEdit({ kind: "bill" })} />
      <PRows>{bills.length ? bills.map(({ b, s }) => (
        <PRow key={b.id} title={b.name} extra={b.amount ? money(b.amount) : undefined} onPress={() => setEdit({ kind: "bill", rec: b })}
          sub={(b.autopay ? "Autopay · " : "") + (s.paid ? "Paid for " + MONTHS_LONG[fromYmd(k).getMonth()] + " · next " + fmtDay(s.date) : s.days < 0 ? "Overdue since " + fmtDay(s.date) : "Due " + fmtDayW(s.date))}
          right={b.autopay && !s.paid ? <Tag tone="muted">auto</Tag> : <Chip on={s.paid} late={!s.paid && s.days < 0} label={s.paid ? "Paid" : "Mark paid"} onPress={() => pay(b, s.mk, s.paid)} />} />
      )) : <Muted>Add rent, utilities, daycare and anything with a due date.</Muted>}</PRows>

      <SecHead label="Home upkeep" action="Add a task" onAction={() => setEdit({ kind: "upkeep" })} />
      <PRows>{ups.length ? ups.map(({ u, n }) => (
        <PRow key={u.id} title={u.name} onPress={() => setEdit({ kind: "upkeep", rec: u })}
          sub={`Every ${Number(u.every) || 3} ${Number(u.every) === 1 ? "month" : "months"} · ${u.last ? "last done " + fmtDay(u.last) : "not done yet"}`}
          right={<View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Tag tone={n.days < 0 ? "warn" : n.days <= 14 ? "sand" : "muted"}>{n.days < 0 ? "overdue" : n.days === 0 ? "due" : fmtDay(n.date)}</Tag>
            <Chip label="Done" onPress={() => { const was = u.last; save(fam.merge("home", u.id, { last: k })); toast({ text: "Nice. Next reminder set", undo: () => save(fam.merge("home", u.id, { last: was || null })) }); }} />
          </View>} />
      )) : <Muted>Filters, smoke detectors, oil changes. Add them once and get reminded.</Muted>}</PRows>

      <SecHead label="Subscriptions" action="Add" onAction={() => setEdit({ kind: "sub" })} />
      <PRows>{subs.length ? subs.map(({ s, n }) => (
        <PRow key={s.id} title={s.name} onPress={() => setEdit({ kind: "sub", rec: s })} sub={n ? "Renews " + fmtDay(n.date) : "No renewal date"}
          right={<T size={15.5} weight="medium" style={{ fontVariant: ["tabular-nums"] }}>{money(s.amount || 0)}<T size={12.5} muted>/{s.cycle === "yearly" ? "yr" : "mo"}</T></T>} />
      )) : <Muted>Track streaming, apps and deliveries so renewals don&apos;t sneak up.</Muted>}</PRows>
      <EntSheet value={edit} onClose={() => setEdit(null)} />
    </Screen>
  );
}

function Muted({ children }: { children: string }) {
  return <T size={14} muted style={{ paddingVertical: 14 }}>{children}</T>;
}

function Chip({ label, onPress, on, late }: { label: string; onPress: () => void; on?: boolean; late?: boolean }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1.5, borderColor: on ? c.ink : late ? c.rose : c.line, backgroundColor: on ? c.ink : c.surface, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14, minHeight: 36 }}>
      {on ? <Ico n="tick" s={12} sw={3.2} color={c.bg} /> : null}<T size={14} weight="medium" color={on ? c.bg : late ? c.roseInk : c.ink}>{label}</T>
    </Pressable>
  );
}
