// Search everything: plans, lists, medicine, documents, contacts, bills and more (the web app's search sheet).
import { useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useCol, useFamily } from "@/lib/store";
import { fromHHMM } from "@/lib/entities";
import { memberName } from "@/lib/family";
import { fmtDay, fmtDayW, fmtT, money } from "@/lib/today";
import type { Chore, Contact, Countdown, Doc, Event, Health, Home, Item, Meal, Med, Member, Note, Routine, School, Sitter, Trip } from "@/lib/types";
import { T } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { EntSheet, type EntEdit } from "@/ui/EntSheet";
import { EventSheet } from "@/ui/EventSheet";
import { openView } from "@/ui/Section";
import type { ViewKey } from "@/ui/group";
import { useSave } from "@/ui/useSave";
import { font, useColors } from "@/ui/theme";
import { Eyebrow, PRows } from "@/ui/web";

type Hit = { k: string; title: string; sub: string; hay: string; go: () => void };

export default function Search() {
  const c = useColors(), fam = useFamily(), save = useSave();
  const members = useCol<Member>("members");
  const events = useCol<Event>("events"), items = useCol<Item>("items"), notes = useCol<Note>("notes"), chores = useCol<Chore>("chores");
  const routines = useCol<Routine>("routines"), meds = useCol<Med>("meds"), health = useCol<Health>("health"), contacts = useCol<Contact>("contacts");
  const docs = useCol<Doc>("docs"), school = useCol<School>("school"), home = useCol<Home>("home"), trips = useCol<Trip>("trips");
  const countdowns = useCol<Countdown>("countdowns"), meals = useCol<Meal>("meals");
  const sitter = (fam.get("info", "sitter") || {}) as Sitter;
  const [q, setQ] = useState(""), [ent, setEnt] = useState<EntEdit>(null), [ev, setEv] = useState<{ e: Event; day: string } | null>(null);
  const name = (id?: string) => memberName(members, id);
  const idx = useMemo(() => {
    const out: Hit[] = [];
    const add = (k: string, title: unknown, sub: string, go: () => void) => { if (title) out.push({ k, title: String(title), sub, hay: (title + " " + sub).toLowerCase(), go }); };
    const view = (v: ViewKey) => () => openView(v);
    events.forEach(e => add("Plan", e.title, [e.date ? fmtDayW(e.date) : "", e.allDay ? "All day" : fmtT(e.start), e.place, e.note].filter(Boolean).join(" · "), () => setEv({ e, day: e.date })));
    items.forEach(i => add("List", i.text, i.list || "Groceries", view("lists")));
    notes.forEach(n => add("Fridge", n.text, "Note on the fridge", () => router.push("/notes")));
    chores.forEach(x => add("Chore", x.title, name(x.member), view("chores")));
    routines.forEach(r => add("Routine", r.name, [name(r.member), (r.steps || []).map(st => st.text).join(", ")].join(" · "), view("routines")));
    meds.forEach(m => add("Medicine", m.name, [name(m.member), m.dose, (m.times || []).map(t => fmtT(fromHHMM(t))).join(", ")].filter(Boolean).join(" · "), () => setEnt({ kind: "med", rec: m })));
    health.forEach(h => add("Health", h.title, [name(h.member), h.note].filter(Boolean).join(" · "), () => setEnt({ kind: "record", rec: h })));
    contacts.forEach(x => add("Contact", x.name, [x.phone, x.email, x.note].filter(Boolean).join(" · "), () => setEnt({ kind: "contact", rec: x })));
    docs.forEach(d => add("Document", d.title, [d.where, d.expires ? "expires " + fmtDay(d.expires) : "", d.note].filter(Boolean).join(" · "), () => setEnt({ kind: "doc", rec: d })));
    school.forEach(x => add("School", x.title, x.due ? "due " + fmtDay(x.due) : "", view("school")));
    home.forEach(x => add(x.kind === "bill" ? "Bill" : x.kind === "sub" ? "Subscription" : "Home", x.name, x.amount ? money(x.amount) : "", view("home")));
    trips.forEach(t => add("Trip", t.name, [t.where, t.start ? fmtDay(t.start) : ""].filter(Boolean).join(" · "), () => router.push({ pathname: "/trips/[id]", params: { id: t.id } })));
    countdowns.forEach(x => add("Big day", x.title, x.date ? fmtDay(x.date) : "", () => setEnt({ kind: "countdown", rec: x })));
    meals.forEach(m => m.dish && add("Dinner", m.dish, fmtDayW(m.id), view("meals")));
    ([["Address", sitter.address], ["Wi-Fi", sitter.wifi], ["House rules", sitter.rules], ["House notes", sitter.notes]] as [string, string | undefined][]).forEach(([l, v]) => v && add("House", l, v, view("sitter")));
    members.forEach(m => add("Person", m.name, m.status || "", () => router.push("/family")));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fam.version]);
  const t = q.trim().toLowerCase(), words = t.split(/\s+/), hits = t ? idx.filter(x => words.every(w => x.hay.includes(w))).slice(0, 40) : [];

  return (
    <Screen title="Search" backLabel="Today">
      <View style={{ gap: 6 }}>
        <T size={13} weight="medium" muted>Search everything</T>
        <TextInput value={q} onChangeText={setQ} autoFocus placeholder="Passport, dentist, Wi-Fi, milk…" placeholderTextColor={c.muted} returnKeyType="search" autoCorrect={false}
          accessibilityLabel="Search everything" style={{ minHeight: 50, borderWidth: 1.5, borderColor: c.line, borderRadius: 12, backgroundColor: c.surface, paddingHorizontal: 14, fontSize: 16, fontFamily: font.regular, color: c.ink }} />
      </View>
      <View style={{ marginTop: 12 }}>
        {!t ? <T size={12.5} muted>Plans, lists, medicine, documents, contacts, bills and more.</T>
          : hits.length ? <PRows>{hits.map((x, i) => (
            <Pressable key={i} onPress={x.go} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11 }}>
              <View style={{ width: 76 }}><Eyebrow><T size={10.5}>{x.k}</T></Eyebrow></View>
              <View style={{ flex: 1, minWidth: 0 }}><T weight="medium">{x.title}</T>{x.sub ? <T size={12.5} muted numberOfLines={1}>{x.sub}</T> : null}</View>
            </Pressable>
          ))}</PRows> : <T size={14} muted>Nothing matches “{q.trim()}”.</T>}
      </View>
      <EntSheet value={ent} onClose={() => setEnt(null)} />
      <EventSheet value={ev?.e || null} day={ev?.day} members={members} onClose={() => setEv(null)}
        onSave={v => { const { id, ...d } = v; save(fam.set("events", id || null, { ...(id ? fam.get("events", id) : {}), ...d })); setEv(null); }}
        onDelete={v => { save(fam.remove("events", v.id!)); setEv(null); }}
        onSkip={(v, d) => { save(fam.merge("events", v.id!, { skip: { [d]: true } })); setEv(null); }} />
    </Screen>
  );
}
