// Baby log: today's sleep, feeds and diapers on a 24-hour ring, three big buttons to log, and today's list
// (the web app's Baby screen). One log per day, shared with everyone.
import { Pressable, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { router } from "expo-router";
import { member as TONES } from "@heytribe/ui-tokens";
import { useCol, useFamily } from "@/lib/store";
import { useSession } from "@/lib/session";
import { addDays, dowIdx, eventsOn, fromYmd, nowMin, rid, todayKey, ymd } from "@/lib/dates";
import { memberName } from "@/lib/family";
import { fmtT } from "@/lib/today";
import type { BabyDay, BabyEntry, Event, Member } from "@/lib/types";
import { T, useToast } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { Face, Ico } from "@/ui/art";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";
import { Empty, Eyebrow, GhostBtn, IconBox, PRow, PRows } from "@/ui/web";

const DOW_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const dur = (m: number) => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`);
const OLIVE = TONES.dot.olive, BLUE = TONES.dot.blue, SAND = TONES.dot.sand;

export default function Baby() {
  const fam = useFamily(), save = useSave(), toast = useToast(), c = useColors();
  const { me } = useSession();
  const members = useCol<Member>("members");
  const events = useCol<Event>("events").filter(e => e.title && e.date);
  const days = useCol<BabyDay>("baby");
  const b = members.find(m => m.style === "baby");
  const k = todayKey(), now = nowMin();
  const E = (days.find(x => x.id === k)?.entries || []).filter(e => e && ["feed", "sleep", "diaper"].includes(e.kind));
  const write = (next: BabyEntry[]) => save(fam.set("baby", k, { entries: next }));
  if (!b) return (
    <Screen title="Baby log">
      <Empty hand="no little one yet" body="Add a family member with the baby look to start logging feeds, sleep and diapers." />
      <GhostBtn label="Add a baby" onPress={() => router.push("/family")} style={{ marginTop: 12 }} />
    </Screen>
  );

  const log = (kind: string) => {
    const cur = E.slice();
    if (kind === "sleep") {
      const open = cur.find(e => e.kind === "sleep" && e.end == null);
      write(open ? cur.map(e => (e.id === open.id ? { ...e, end: Math.max(now, e.at + 1) } : e)) : [...cur, { id: rid(), kind: "sleep", at: now, end: null, by: me || undefined }]);
      toast({ text: open ? "Woke up" : "Sleep started" });
    } else {
      write([...cur, { id: rid(), kind, at: now, by: me || undefined }]);
      toast({ text: kind === "feed" ? "Feed logged" : "Diaper logged", undo: () => write(cur) });
    }
  };

  // the ring, drawn as the web draws it
  const C = 140, R = 104, f1 = (n: number) => n.toFixed(1);
  const pt = (min: number, r: number) => { const a = (min / 1440) * 2 * Math.PI - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const arc = (a: number, b2: number) => { b2 = Math.min(b2, 1439.5); if (b2 - a < 4) b2 = a + 4; const [x1, y1] = pt(a, R), [x2, y2] = pt(b2, R);
    return `<path d="M${f1(x1)} ${f1(y1)} A${R} ${R} 0 ${b2 - a > 720 ? 1 : 0} 1 ${f1(x2)} ${f1(y2)}" fill="none" stroke="${OLIVE}" stroke-width="18" stroke-linecap="round"/>`; };
  let ring = `<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="${c.line}" stroke-width="18"/>`, sleepMin = 0, feeds = 0, diapers = 0;
  E.forEach(e => {
    if (e.kind === "sleep") { const end = e.end == null ? now : e.end; sleepMin += Math.max(0, end - e.at); ring += arc(e.at, end); }
    if (e.kind === "feed") { feeds++; const [x, y] = pt(e.at, R + 26); ring += `<circle cx="${f1(x)}" cy="${f1(y)}" r="6" fill="${BLUE}"/>`; }
    if (e.kind === "diaper") { diapers++; const [x1, y1] = pt(e.at, R - 18), [x2, y2] = pt(e.at, R - 29); ring += `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${SAND}" stroke-width="4" stroke-linecap="round"/>`; }
  });
  const [nx, ny] = pt(now, R + 12); ring += `<circle cx="${f1(nx)}" cy="${f1(ny)}" r="5.5" fill="${c.rose}"/>`;
  const lastFeed = E.filter(e => e.kind === "feed").sort((a, z) => z.at - a.at)[0];
  const ago = lastFeed ? Math.max(0, now - lastFeed.at) : null;
  const sleeping = E.find(e => e.kind === "sleep" && e.end == null);
  let next: { e: Event; day: string } | null = null;
  for (let i = 0; i <= 90 && !next; i++) { const day = ymd(addDays(new Date(), i)); const hit = eventsOn(events, day).find(e => !e.allDay && e.member === b.id && (day !== k || e.start > now)); if (hit) next = { e: hit, day }; }
  const list = E.slice().sort((a, z) => z.at - a.at);
  return (
    <Screen title={b.name} sub="Baby log · today" lead={<Face m={b} size={48} />}>
      <View style={{ width: 280, height: 280, alignSelf: "center", marginTop: 10 }} accessibilityLabel="Today's sleep, feeds and diapers on a 24-hour clock">
        <SvgXml xml={`<svg viewBox="0 0 280 280">${ring}</svg>`} width={280} height={280} />
        <T size={11} color={c.muted} style={{ position: "absolute", top: 140 - 66 - 7, width: 280, textAlign: "center" }}>12a</T>
        <T size={11} color={c.muted} style={{ position: "absolute", top: 140 + 66 - 7, width: 280, textAlign: "center" }}>12p</T>
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
          <Eyebrow>{sleeping ? "Asleep for" : "Last fed"}</Eyebrow>
          <T size={36} weight="bold" style={{ lineHeight: 40, fontVariant: ["tabular-nums"] }}>{sleeping ? dur(now - sleeping.at) : ago == null ? "—" : dur(ago) + " ago"}</T>
          <T size={12.5} color={c.muted}>{sleeping ? "since " + fmtT(sleeping.at) : lastFeed ? fmtT(lastFeed.at) + " · " + memberName(members, lastFeed.by) : "no feeds logged"}</T>
        </View>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 14, flexWrap: "wrap", marginTop: 4 }}>
        <Legend color={OLIVE} label={`Sleep ${dur(sleepMin)}`} /><Legend round color={BLUE} label={`Feeds ${feeds}`} /><Legend color={SAND} label={`Diapers ${diapers}`} />
      </View>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
        <LogBtn icon="bottle" tone="blue" label="Feed" onPress={() => log("feed")} />
        <LogBtn icon={sleeping ? "clock" : "moon"} tone="olive" label={sleeping ? "Woke up" : "Sleep"} active={!!sleeping} onPress={() => log("sleep")} />
        <LogBtn icon="drop" tone="sand" label="Diaper" onPress={() => log("diaper")} />
      </View>
      {next ? (
        <View style={{ marginTop: 14, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 16, backgroundColor: c.sageSoft }}>
          <T size={20} weight="semibold" color={c.deep}>Next up: {next.e.title}, {next.day === k ? "today" : DOW_LONG[dowIdx(fromYmd(next.day))]} at {fmtT(next.e.start)}</T>
        </View>
      ) : null}
      <View style={{ marginTop: 18 }}>
        <Eyebrow style={{ marginBottom: 8 }}>Today&apos;s log</Eyebrow>
        <PRows>{list.length ? list.map(e => {
          const meta = ({ feed: ["bottle", "Feed", "blue"], sleep: ["moon", e.end == null ? "Sleeping now" : "Sleep · " + dur((e.end || 0) - e.at), "olive"], diaper: ["drop", "Diaper", "sand"] } as Record<string, string[]>)[e.kind];
          return <PRow key={e.id} title={meta[1]} left={<IconBox icon={meta[0]} tone={meta[2]} size={38} />}
            sub={`${fmtT(e.at)}${e.end != null && e.kind === "sleep" ? " – " + fmtT(e.end) : ""} · ${memberName(members, e.by)}`}
            right={<Pressable onPress={() => { const cur = E.slice(); write(cur.filter(x => x.id !== e.id)); toast({ text: "Removed", undo: () => write(cur) }); }} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove this entry"
              style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center" }}><Ico n="x" s={16} sw={2} color={c.faint} /></Pressable>} />;
        }) : <T size={14} muted style={{ paddingVertical: 14 }}>Nothing logged yet. Tap Feed, Sleep or Diaper as it happens.</T>}</PRows>
      </View>
    </Screen>
  );
}

function Legend({ round, color, label }: { round?: boolean; color: string; label: string }) {
  const c = useColors();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: round ? 5 : 3, backgroundColor: color }} /><T size={12.5} color={c.muted}>{label}</T></View>;
}

function LogBtn({ icon, tone, label, onPress, active }: { icon: string; tone: string; label: string; onPress: () => void; active?: boolean }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flex: 1, alignItems: "center", gap: 8, paddingVertical: 14, borderRadius: 20, borderWidth: active ? 2.5 : 1,
      borderColor: active ? OLIVE : c.line, backgroundColor: c.surface }}>
      <View style={{ borderRadius: 22, overflow: "hidden" }}><IconBox icon={icon} tone={tone} size={44} /></View><T size={15} weight="medium">{label}</T>
    </Pressable>
  );
}
