// Today: the same screen as the web app's Today (apps/web/src/tribe/views/Today.jsx). The day in big type,
// the morning brief, what needs attention, countdowns, today's plans, the fridge and the at-a-glance panels.
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useCol, useFamily } from "@/lib/store";
import { useSession } from "@/lib/session";
import { addDays, dayDiff, dowIdx, eventsOn, nowMin, todayKey, ymd, MONTHS, DOW } from "@/lib/dates";
import { choreDone, choreOn, memberName, nextCountdown, sortMembers } from "@/lib/family";
import { billState, fmtDayW, fmtT, headsUp, hhmm, medActive, rel } from "@/lib/today";
import type { BabyDay, Chore, Countdown, Doc, Event, Health, Home, Item, Meal, Med, Member, Note, Routine, School, Trip } from "@/lib/types";
import { T } from "@/ui/kit";
import { Face, Mark } from "@/ui/art";
import { EventSheet } from "@/ui/EventSheet";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";
import { openHeyTribe } from "@/ui/HeyTribe";
import { openView } from "@/ui/Section";
import { Big, CountdownRow, Empty, Eyebrow, Glance, IconBtn, Li, Meter, NoteCard, SAct, SampleBar, Sect, Timeline, WhoFace, type Panel } from "@/ui/web";

const DOW_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SECTIONS = ["attention", "countdowns", "plans", "fridge", "glance"] as const;
type Layout = { order?: string[]; hidden?: string[]; panels?: string[]; brief?: boolean };

export default function Today() {
  const c = useColors(), insets = useSafeAreaInsets(), fam = useFamily(), save = useSave();
  const { me } = useSession();
  const members = sortMembers(useCol<Member>("members"));
  const events = useCol<Event>("events").filter(e => e.title && e.date);
  const chores = useCol<Chore>("chores").filter(x => x.title);
  const notes = useCol<Note>("notes").filter(n => n.text).sort((a, b) => (b.at || 0) - (a.at || 0));
  const meds = useCol<Med>("meds").filter(m => m.name);
  const home = useCol<Home>("home");
  const school = useCol<School>("school");
  const docs = useCol<Doc>("docs");
  const health = useCol<Health>("health");
  const trips = useCol<Trip>("trips");
  const items = useCol<Item>("items");
  const meals = useCol<Meal>("meals");
  const routines = useCol<Routine>("routines");
  const baby = useCol<BabyDay>("baby");
  const countdowns = useCol<Countdown>("countdowns").filter(x => x.title && x.date);
  const [edit, setEdit] = useState<{ e: Partial<Event>; day?: string } | null>(null);
  const [allAttn, setAllAttn] = useState(false);

  const d = new Date(), k = todayKey(), now = nowMin();
  const meM = members.find(m => m.id === me);
  const L = ((meM as Member & { layout?: Layout })?.layout || {}) as Layout;
  const order = [...(L.order || []).filter(x => (SECTIONS as readonly string[]).includes(x)), ...SECTIONS.filter(x => !(L.order || []).includes(x))];
  const hidden = L.hidden || [];
  const name = (id?: string) => memberName(members, id);
  const dish = (key: string) => meals.find(m => m.id === key)?.dish;

  // the brief
  const evs = eventsOn(events, k);
  const next = evs.find(e => !e.allDay && e.end > now);
  const cds = countdowns.map(x => ({ x, day: nextCountdown(x, k) })).map(o => ({ ...o, n: dayDiff(k, o.day) })).filter(o => o.n >= 0).sort((a, b) => a.n - b.n);
  const cdToday = cds.filter(o => o.n === 0);
  const hr = d.getHours(), hi = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  const brief = (
    <T size={15} style={{ lineHeight: 22, marginTop: 6 }}>
      {cdToday.length ? <><B>Today&apos;s the day: {cdToday.map(o => o.x.title).join(", ")}!</B> </> : null}
      {evs.length ? `${evs.length} ${evs.length === 1 ? "plan" : "plans"} today.` : "Nothing on the calendar today."}
      {next ? <> Next up: <B>{next.title}</B> at {fmtT(next.start)}{next.member && next.member !== "all" ? " with " + name(next.member) : ""}{next.driver ? ", " + name(next.driver) + " driving" : ""}.</> : evs.length ? " That's everything for today." : null}
      {dish(k) ? <> Dinner is <B>{dish(k)}</B>.</> : null}
    </T>
  );

  // needs attention
  const hu = headsUp({ members, meds, home, school, docs, health, trips });
  const goHeads = (go: string, trip?: string) => (go === "trip" && trip ? router.push({ pathname: "/trips/[id]", params: { id: trip } }) : openView(go as "health" | "home" | "school" | "docs"));

  // timeline
  let nowAt = evs.length;
  const tl = evs.map((e, i) => {
    if (nowAt === evs.length && !e.allDay && e.start > now) nowAt = i;
    const sub = [e.member === "all" ? "Everyone" : name(e.member), e.driver ? name(e.driver) + " drives" : "", e.place || ""].filter(Boolean).join(" · ");
    return { id: e.id, time: e.allDay ? "All day" : fmtT(e.start), title: e.title, sub, past: !e.allDay && e.end <= now, repeat: !!e.repeat,
      who: <WhoFace id={e.member} members={members} size={30} />, onPress: () => setEdit({ e, day: k }) };
  });

  // at a glance
  const due = chores.filter(ch => choreOn(ch, k)), doneCount = due.filter(ch => choreDone(ch, k)).length;
  const groceries = items.filter(i => !i.checked && (i.list || "Groceries") === "Groceries");
  const doses: { m: Med; t: string; given: boolean }[] = [];
  meds.forEach(m => { if (!medActive(m, k)) return; (m.times || []).forEach(t => doses.push({ m, t, given: !!m.log?.[k]?.[t] })); });
  doses.sort((a, b) => hhmm(a.t) - hhmm(b.t));
  const bills = home.filter(b => b.kind === "bill" && b.name).map(b => ({ b, st: billState(b) })).filter(x => !x.st.paid).sort((a, b) => a.st.days - b.st.days);
  let st = 0, sd = 0; routines.forEach(r => { const dn = r.done?.[k] || {}; (r.steps || []).forEach(s => { st++; if (dn[s.id]) sd++; }); });
  const slips = school.filter(x => x.kind === "slip" && !x.done);
  const bb = members.find(m => m.style === "baby");
  const feeds = (baby.find(x => x.id === k)?.entries || []).filter(e => e.kind === "feed").sort((a, b) => b.at - a.at);
  const lastFed = !feeds.length ? "No feeds yet today" : (() => { const ago = Math.max(0, now - feeds[0].at); return ago < 60 ? `Fed ${ago}m ago` : `Fed ${Math.floor(ago / 60)}h ${ago % 60}m ago`; })();
  const people = members.filter(m => m.style !== "baby");
  const hiddenPanels = L.panels || [];
  const panels = ([
    ["chores", (): Panel => ({ key: "chores", tone: "rose", icon: "check", title: "Chores", big: <Big n={doneCount} small={`of ${due.length} done`} />, onPress: () => openView("chores"),
      body: <View style={{ gap: 6 }}>{people.map(m => { const mine = due.filter(ch => ch.member === m.id); if (!mine.length) return null; const dn = mine.filter(ch => choreDone(ch, k)).length;
        return <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Face m={m} size={24} /><T size={13.5} style={{ flex: 1 }}>{m.name}</T><Meter sm pct={(dn / mine.length) * 100} /><T size={12.5} color={c.muted}>{dn}/{mine.length}</T></View>; })}</View> })],
    ["dinner", (): Panel => ({ key: "dinner", tone: "sand", icon: "pot", title: "Dinner", body: <View>{[0, 1, 2].map(i => { const kk = ymd(addDays(new Date(), i)); return <Li key={i} a={i === 0 ? "Tonight" : DOW[dowIdx(addDays(new Date(), i))]} b={dish(kk) || "not planned"} />; })}</View> })],
    ["groceries", (): Panel => ({ key: "groceries", tone: "sage", icon: "cart", title: "Groceries", big: <Big n={groceries.length} small={groceries.length === 1 ? "item" : "items"} />,
      body: <View>{groceries.slice(0, 3).map(i => <Li key={i.id} a={i.text} />)}{groceries.length > 3 ? <T size={13} color={c.muted} style={{ marginTop: 4 }}>+ {groceries.length - 3} more</T> : null}</View> })],
    ["meds", (): Panel | null => doses.length ? { key: "meds", tone: "blue", icon: "heart", title: "Meds today", big: <Big n={doses.filter(x => x.given).length} small={`of ${doses.length} given`} />,
      body: <View>{doses.slice(0, 3).map((x, i) => <Li key={i} a={`${x.m.name} · ${name(x.m.member)}`} b={fmtT(hhmm(x.t))} done={x.given} />)}</View> } : null],
    ["bills", (): Panel | null => bills.length ? { key: "bills", tone: "olive", icon: "dollar", title: "Bills to pay", body: <View>{bills.slice(0, 3).map(({ b, st: s }) => <Li key={b.id} a={b.name} b={s.days < 0 ? "overdue" : rel(s.days)} />)}</View> } : null],
    ["routines", (): Panel | null => st ? { key: "routines", tone: "sand", icon: "sun", title: "Routines", big: <Big n={sd} small={`of ${st} steps`} />, body: <Meter pct={(sd / st) * 100} /> } : null],
    ["baby", (): Panel | null => bb ? { key: "baby", tone: "olive", icon: "bottle", title: bb.name, body: <T size={14}>{lastFed}</T> } : null],
    ["school", (): Panel | null => slips.length ? { key: "school", tone: "sage", icon: "book", title: "School forms", big: <Big n={slips.length} small="to sign" />, body: <View>{slips.slice(0, 2).map(x => <Li key={x.id} a={x.title || ""} b={x.due ? fmtDayW(x.due).split(", ")[1] : ""} />)}</View> } : null],
  ] as [string, () => Panel | null][]).filter(([key]) => !hiddenPanels.includes(key)).map(([, f]) => f()).filter(Boolean) as Panel[];

  const SEC: Record<string, () => React.ReactNode> = {
    attention: () => hu.length ? (
      <Sect key="attention" tone="rose" icon="bell" title="Needs attention" action={<T size={13} color={c.muted}>{hu.length}</T>}>
        <View style={{ backgroundColor: c.surface, borderRadius: 18, paddingVertical: 4, paddingHorizontal: 14 }}>
          {hu.slice(0, allAttn ? 99 : 4).map((h, i, arr) => (
            <Pressable key={i} onPress={() => goHeads(h.go, h.trip)} accessibilityRole="button"
              style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, borderBottomWidth: i < arr.length - 1 || (hu.length > 4 && !allAttn) ? 1 : 0, borderBottomColor: c.line }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: ({ blue: "#6B8BA4", sand: "#C9A66B", rose: "#B08A84", olive: "#8A8F6B", sage: "#5E8C7A" })[h.tone] }} />
              <T size={14.5} style={{ flex: 1 }}>{h.text}</T>
            </Pressable>
          ))}
          {hu.length > 4 && !allAttn ? <Pressable onPress={() => setAllAttn(true)} style={{ paddingVertical: 11 }}><T size={13} weight="semibold" color={c.sageInk}>Show {hu.length - 4} more</T></Pressable> : null}
        </View>
      </Sect>) : null,
    countdowns: () => (
      <Sect key="countdowns" tone="" icon="clock" title="Counting down" action={<SAct label="Add" onPress={() => router.push("/countdowns")} />}>
        <CountdownRow list={cds.map(o => ({ id: o.x.id, title: o.x.title, n: o.n, day: o.day, tone: o.x.tone, yearly: o.x.yearly, member: o.x.member && o.x.member !== "all" ? members.find(m => m.id === o.x.member) : null }))}
          dayLabel={fmtDayW} onOpen={() => router.push("/countdowns")} onAdd={() => router.push("/countdowns")} />
      </Sect>),
    plans: () => (
      <Sect key="plans" tone="blue" icon="cal" title="Today's plans" action={<SAct label="Add" onPress={() => setEdit({ e: { date: k, member: me || "all" } })} />}>
        {evs.length ? <Timeline items={tl} nowAt={nowAt} /> : <Empty hand="a clear day" body="Add a plan, or tell Hey Tribe what's coming up." />}
      </Sect>),
    fridge: () => (
      <Sect key="fridge" tone="sage" icon="note" title="On the fridge" action={<SAct label="Note" onPress={() => router.push("/notes")} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {members.map(m => (
            <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: c.surface, borderRadius: 999, paddingVertical: 4, paddingLeft: 4, paddingRight: 12, borderWidth: 1, borderColor: c.line }}>
              <Face m={m} size={26} /><T size={12.5}><T size={12.5} weight="semibold">{m.name}</T> <T size={12.5} color={c.muted}>{m.status || "—"}</T></T>
            </View>
          ))}
        </ScrollView>
        <View style={{ marginTop: 12, backgroundColor: "rgba(255,255,255,0.55)", borderRadius: 18, padding: 14 }}>
          {notes.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 16 }}>
              {notes.slice(0, 6).map(n => <NoteCard key={n.id} text={n.text} tone={n.tone} pin={hash(n.id)} who={{ m: members.find(m => m.id === n.by), name: name(n.by) }} onPress={() => router.push("/notes")} />)}
            </View>
          ) : <Empty hand="bare fridge" body="Stick up a note, a reminder or a dinner poll." />}
          <View style={{ flexDirection: "row", gap: 8, marginTop: 22, justifyContent: "center", flexWrap: "wrap" }}>
            <Ghost label="Add note" onPress={() => router.push("/notes")} />
            <Ghost label="Start a poll" onPress={() => router.push("/poll")} />
          </View>
        </View>
      </Sect>),
    glance: () => panels.length ? <Sect key="glance" tone="sand" icon="grid" title="At a glance"><Glance panels={panels} /></Sect> : null,
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 40 }}>
        <SampleBar />
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <Eyebrow>{fam.tribe?.name || ""} · {MONTHS[d.getMonth()]} {d.getDate()}</Eyebrow>
            <T size={44} weight="bold" style={{ lineHeight: 50, marginTop: 4, letterSpacing: -0.5 }}>{DOW_LONG[dowIdx(d)]}</T>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 4 }}>
            <IconBtn icon="search" label="Search everything" onPress={() => router.push("/search")} />
            <Pressable onPress={() => router.push("/family")} accessibilityRole="button" accessibilityLabel="Family and settings"><Face m={meM} size={46} /></Pressable>
          </View>
        </View>
        {L.brief !== false ? (
          <View style={{ marginTop: 18, backgroundColor: c.sageSoft, borderTopLeftRadius: 4, borderTopRightRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, paddingVertical: 16, paddingHorizontal: 18 }}>
            <T size={15} weight="bold" color={c.deep}>{hi}, {meM?.name || "there"}</T>
            {brief}
            <Pressable onPress={openHeyTribe} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}>
              <Mark w={16} /><T size={13} color={c.muted} style={{ textDecorationLine: "underline" }}>Tell Hey Tribe something</T>
            </Pressable>
          </View>
        ) : null}
        {order.filter(x => !hidden.includes(x)).map(x => SEC[x]())}
      </ScrollView>
      <EventSheet value={edit?.e || null} day={edit?.day} members={members} onClose={() => setEdit(null)}
        onSave={v => { const { id, ...rest } = v; save(fam.set("events", id || null, { ...(id ? fam.get("events", id) : {}), ...rest })); setEdit(null); }}
        onDelete={v => { save(fam.remove("events", v.id!)); setEdit(null); }}
        onSkip={(v, day) => { save(fam.merge("events", v.id!, { skip: { [day]: true } })); setEdit(null); }} />
    </View>
  );
}

function B({ children }: { children: React.ReactNode }) {
  return <T size={15} weight="semibold">{children}</T>;
}
function Ghost({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return <Pressable onPress={onPress} accessibilityRole="button" style={{ borderWidth: 1.5, borderColor: c.line, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: c.surface }}><T size={14} weight="semibold">{label}</T></Pressable>;
}
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
