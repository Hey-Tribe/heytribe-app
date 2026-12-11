// The web app's building blocks on the phone (apps/web/src/tribe/app.css and ui.jsx): tinted Today sections, page heads,
// tinted sections with an icon and a big heading, the morning brief, countdown cards, the plans timeline,
// the fridge and the at-a-glance panels.
import { Linking, Pressable, ScrollView, View, useColorScheme, type StyleProp, type ViewStyle } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { member as TONES, type MemberColor } from "@heytribe/ui-tokens";
import { Face, Faces, Ico } from "./art";
import { T } from "./kit";
import { useColors } from "./theme";

export type SecTone = "" | "rose" | "blue" | "sage" | "sand";

/** Mix `a` into `b` by `pct` percent (CSS color-mix in srgb). */
export function mix(a: string, b: string, pct: number) {
  const h = (x: string) => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16));
  const A = h(a), B = h(b), p = pct / 100;
  return "#" + A.map((v, i) => Math.round(v * p + B[i] * (1 - p)).toString(16).padStart(2, "0")).join("");
}
export const okTone = (x?: string): MemberColor => (["sage", "blue", "rose", "olive", "sand"].includes(x || "") ? (x as MemberColor) : "sage");
export function useTone() {
  const dark = useColorScheme() === "dark";
  return { bg: (t?: string) => (dark ? TONES.dark : TONES.light)[okTone(t)], solid: (t?: string) => TONES.dot[okTone(t)] };
}

export function Sect({ tone, icon, title, action, children }: { tone: SecTone; icon: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  const c = useColors(), pct = { rose: 10, blue: 9, sage: 10, sand: 12, "": 0 }[tone];
  const toneColor = tone ? TONES.dot[tone] : c.sageInk;
  return (
    <View style={{ marginTop: 14, paddingTop: 18, paddingHorizontal: 16, paddingBottom: 20, borderRadius: 26, overflow: "hidden",
      backgroundColor: tone ? mix(TONES.dot[tone], c.surface, pct) : c.surface, borderWidth: tone ? 0 : 1, borderColor: c.line }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <View style={{ width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: tone ? c.surface : c.sageSoft,
          shadowColor: c.line, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 0, height: 1 } }}>
          <Ico n={icon} s={17} sw={2} color={toneColor} />
        </View>
        <View style={{ flex: 1 }} accessibilityRole="header"><T size={22} weight="bold" style={{ letterSpacing: -0.2 }}>{title}</T></View>
        {action}
      </View>
      {children}
    </View>
  );
}
export function SAct({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button"><T size={13} weight="semibold" color={c.sageInk}>+ {label}</T></Pressable>;
}

export function Eyebrow({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={style}><T size={11} weight="semibold" color={c.muted} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>{children}</T></View>;
}

export function IconBtn({ icon, label, onPress, solid, size = 42 }: { icon: string; label: string; onPress: () => void; solid?: boolean; size?: number }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", borderWidth: 1.5,
        borderColor: solid ? c.ink : c.line, backgroundColor: solid ? c.ink : c.surface }}>
      <Ico n={icon} s={solid ? 20 : 19} sw={solid ? 2.2 : 2} color={solid ? c.bg : c.ink} />
    </Pressable>
  );
}

export { SampleBar } from "./sampleBar";

/* ---------- countdown cards ---------- */
export type CdCard = { id: string; title: string; n: number; day: string; tone?: string; member?: { name: string; color?: string } | null; yearly?: boolean };
export function CountdownRow({ list, dayLabel, onOpen, onAdd }: { list: CdCard[]; dayLabel: (k: string) => string; onOpen: (id: string) => void; onAdd: () => void }) {
  const c = useColors(), tone = useTone();
  const card = { width: 138, minHeight: 158, borderRadius: 22, paddingTop: 14, paddingHorizontal: 14, paddingBottom: 12, gap: 2 } as const;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 2, paddingBottom: 8 }}
      snapToInterval={148} decelerationRate="fast">
      {list.map(x => (
        <Pressable key={x.id} onPress={() => onOpen(x.id)} accessibilityRole="button" accessibilityLabel={`${x.title}, ${x.n === 0 ? "today" : x.n + (x.n === 1 ? " day" : " days") + " to go"}`}
          style={[card, { backgroundColor: tone.bg(x.tone) }, x.n === 0 && { borderWidth: 2, borderColor: c.ink }]}>
          {x.member ? <View style={{ position: "absolute", top: 12, right: 12 }}><Face m={x.member} size={26} /></View> : null}
          <T size={x.n === 0 ? 34 : 40} weight="bold" style={{ lineHeight: x.n === 0 ? 44 : 42, fontVariant: ["tabular-nums"] }}>{x.n === 0 ? "Today!" : x.n}</T>
          <T size={12} color={c.muted}>{x.n === 0 ? "it's here" : x.n === 1 ? "day to go" : "days to go"}</T>
          <View style={{ flex: 1 }} />
          <T size={15} weight="semibold" style={{ lineHeight: 18 }}>{x.title}</T>
          <T size={11.5} color={c.muted}>{dayLabel(x.day)}{x.yearly ? " · yearly" : ""}</T>
        </Pressable>
      ))}
      <Pressable onPress={onAdd} accessibilityRole="button" style={[card, { backgroundColor: c.surface, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.line, justifyContent: "flex-end" }]}>
        <Ico n="plus" s={22} sw={2} color={c.sageInk} />
        <T size={15} weight="semibold" style={{ marginTop: 10, lineHeight: 18 }}>{list.length ? "Add another" : "Add a countdown"}</T>
        <T size={11.5} color={c.muted}>Birthdays, trips, the last day of school</T>
      </Pressable>
    </ScrollView>
  );
}

/* ---------- today's plans as a timeline ---------- */
export type TlItem = { id: string; time: string; title: string; sub: string; past: boolean; repeat?: boolean; who: React.ReactNode; onPress: () => void };
export function Timeline({ items, nowAt }: { items: TlItem[]; nowAt: number }) {
  const c = useColors();
  const rows: React.ReactNode[] = [];
  items.forEach((e, i) => {
    if (i === nowAt) rows.push(<Now key="now" />);
    rows.push(
      <Pressable key={e.id} onPress={e.onPress} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "flex-start", gap: 14, paddingBottom: 16 }}>
        <T size={12.5} weight="medium" color={c.muted} style={{ width: 42, textAlign: "right", paddingTop: 2, fontVariant: ["tabular-nums"] }}>{e.time}</T>
        <View style={{ width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: c.sage, backgroundColor: e.past ? c.sage : c.bg, marginTop: 4, zIndex: 1 }} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <T size={16} weight="medium" strike={e.past} color={e.past ? c.muted : c.ink} style={{ flexShrink: 1 }}>{e.title}</T>
            {e.repeat ? <Ico n="repeat" s={13} sw={2} color={c.faint} /> : null}
          </View>
          {e.sub ? <T size={13} color={c.muted}>{e.sub}</T> : null}
        </View>
        {e.who}
      </Pressable>
    );
  });
  if (nowAt >= items.length) rows.push(<Now key="now" />);
  return (
    <View>
      <View style={{ position: "absolute", left: 55, top: 10, bottom: 22, width: 2, backgroundColor: c.line }} />
      {rows}
    </View>
  );
}

function Now() {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: -4, marginBottom: 12, marginLeft: 50 }} accessible={false}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.rose }} />
      <View style={{ flex: 1, height: 1.5, backgroundColor: c.rose }} />
      <T size={12} weight="bold" color={c.roseInk} style={{ letterSpacing: 0.3 }}>now</T>
    </View>
  );
}

export function WhoFace({ id, members, size = 30 }: { id?: string; members: { id: string; name: string; color?: string; order?: number }[]; size?: number }) {
  if (!id || id === "all") return <Faces list={members} size={Math.round(size * 0.7)} />;
  return <Face m={members.find(m => m.id === id)} size={size} />;
}

export function Empty({ hand, body }: { hand: string; body: string }) {
  const c = useColors();
  return (
    <View style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: c.line, borderRadius: 18, paddingVertical: 22, paddingHorizontal: 18, alignItems: "center" }}>
      {hand ? <T size={17} weight="bold" color={c.sageInk} center>{hand.charAt(0).toUpperCase() + hand.slice(1)}</T> : null}
      <T size={14} color={c.muted} center style={{ marginTop: hand ? 4 : 0 }}>{body}</T>
    </View>
  );
}

/* ---------- at a glance ---------- */
export type Panel = { key: string; tone: string; icon: string; title: string; big?: React.ReactNode; body?: React.ReactNode; wide?: boolean; onPress?: () => void };
export function Glance({ panels }: { panels: Panel[] }) {
  const c = useColors(), tone = useTone();
  if (!panels.length) return null;
  const list = panels.map((p, i) => ({ ...p, wide: p.wide || i === 0 || (panels.length % 2 === 0 && i === panels.length - 1) }));
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {list.map(p => (
        <Pressable key={p.key} onPress={p.onPress} disabled={!p.onPress} accessibilityRole={p.onPress ? "button" : undefined}
          style={{ width: p.wide ? "100%" : "48.4%", backgroundColor: c.surface, borderRadius: 18, borderWidth: 1, borderColor: c.line, padding: 14, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 28, height: 28, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: tone.bg(p.tone) }}><Ico n={p.icon} s={16} color={tone.solid(p.tone)} /></View>
            <T size={13.5} weight="semibold">{p.title}</T>
          </View>
          {p.big ? <View>{p.big}</View> : null}
          {p.body || null}
        </Pressable>
      ))}
    </View>
  );
}
export function Big({ n, small }: { n: number | string; small: string }) {
  const c = useColors();
  return <T size={30} weight="bold" style={{ lineHeight: 34 }}>{n}<T size={13} color={c.muted}> {small}</T></T>;
}
export function Li({ a, b, done }: { a: React.ReactNode; b?: string; done?: boolean }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 }}>
      <T size={14} strike={done} color={done ? c.muted : c.ink} style={{ flex: 1 }} numberOfLines={1}>{a}</T>
      {b ? <T size={12.5} color={c.muted} style={{ fontVariant: ["tabular-nums"] }}>{b}</T> : null}
    </View>
  );
}
export function Meter({ pct, sm }: { pct: number; sm?: boolean }) {
  const c = useColors();
  return <View style={{ height: sm ? 6 : 8, width: sm ? 56 : "100%", borderRadius: 99, backgroundColor: c.pill, overflow: "hidden" }}><View style={{ width: `${Math.round(pct)}%`, height: "100%", backgroundColor: c.sage }} /></View>;
}

/* ---------- the fridge ---------- */
export function NoteCard({ text, tone, who, onPress, pin }: { text: string; tone?: string; who: { m?: { name: string; color?: string } | null; name: string }; onPress: () => void; pin: number }) {
  const c = useColors();
  const bg = ({ white: c.noteWhite, sage: c.noteSage, rose: c.noteRose, blue: c.noteBlue, sand: c.noteSand } as Record<string, string>)[tone || "white"] || c.noteWhite;
  const mag = [c.rose, c.sage, TONES.dot.blue, TONES.dot.olive][pin % 4];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ width: "48.4%", minHeight: 120, backgroundColor: bg, borderRadius: 6, padding: 12, paddingTop: 16, gap: 10, justifyContent: "space-between",
      shadowColor: "#2F3B45", shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 1 }}>
      {pin % 2 ? <View style={{ position: "absolute", top: -6, alignSelf: "center", width: 44, height: 14, backgroundColor: "rgba(255,255,255,0.6)", borderRadius: 2, transform: [{ rotate: "-3deg" }] }} />
        : <View style={{ position: "absolute", top: -5, alignSelf: "center", width: 14, height: 14, borderRadius: 7, backgroundColor: mag }} />}
      <T size={15} weight="medium" style={{ lineHeight: 20 }}>{text}</T>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Face m={who.m} size={22} /><T size={12.5} color={c.muted}>{who.name}</T></View>
    </Pressable>
  );
}
export const goTo = (path: string) => router.push(path as never);

/* ---------- page pieces: the solid add button and the row of people to pick from ---------- */
export const AddBtn = ({ label, onPress }: { label: string; onPress: () => void }) => <IconBtn solid icon="plus" label={label} onPress={onPress} />;

export function PersonChips<M extends { id: string; name: string; color?: string }>({ list, sel, onPick, style }: { list: M[]; sel?: string | null; onPick: (id: string) => void; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }, style]} accessibilityRole="tablist">
      {list.map(p => {
        const on = p.id === sel;
        return (
          <Pressable key={p.id} onPress={() => onPick(p.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={{ flexDirection: "row", alignItems: "center", gap: 7, borderWidth: 1.5, borderColor: on ? c.ink : c.line, borderRadius: 999, paddingTop: 3, paddingBottom: 3, paddingLeft: 3, paddingRight: 13,
              backgroundColor: on ? c.ink : c.surface, minHeight: 36 }}>
            <Face m={p} size={28} /><T size={14} weight="medium" color={on ? c.bg : c.ink}>{p.name}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The web's empty-state line under a screen: "nothing planned. Tap + to add". */
export function HandNote({ children }: { children: string }) {
  const c = useColors();
  return <T size={15} weight="semibold" color={c.sageInk} center style={{ marginTop: 12 }}>{children.charAt(0).toUpperCase() + children.slice(1)}</T>;
}

/* ---------- the web's section heading, paper card, rows and tags ---------- */
export function SecHead({ label, action, onAction }: { label: string; action?: string; onAction?: () => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 24, marginBottom: 10 }}>
      <Eyebrow>{label}</Eyebrow>
      {action && onAction ? <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button"><T size={13} weight="semibold" color={c.sageInk}>+ {action}</T></Pressable> : null}
    </View>
  );
}
export function Paper({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 20 }, style]}>{children}</View>;
}
/** Rows inside a paper card, with hairlines between them. */
export function PRows({ children }: { children: React.ReactNode }) {
  const c = useColors();
  const kids = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return <Paper style={{ paddingHorizontal: 16, paddingVertical: 2 }}>{kids.map((k, i) => <View key={i} style={i ? { borderTopWidth: 1, borderTopColor: c.line } : null}>{k}</View>)}</Paper>;
}
export function PRow({ title, extra, sub, left, right, onPress, strike }: { title: string; extra?: string; sub?: string; left?: React.ReactNode; right?: React.ReactNode; onPress?: () => void; strike?: boolean }) {
  const c = useColors();
  const body = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, minHeight: 56 }}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={16} weight="semibold" strike={strike} color={strike ? c.muted : c.ink}>{title}{extra ? <T size={13} color={c.muted}> · {extra}</T> : null}</T>
        {sub ? <T size={13} color={c.muted} style={{ marginTop: 2 }}>{sub}</T> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button">{body}</Pressable> : body;
}
export function Tag({ children, tone = "sage" }: { children: React.ReactNode; tone?: "sage" | "warn" | "sand" | "blue" | "muted" }) {
  const c = useColors(), t = useTone();
  const [bg, fg] = { sage: [c.sageSoft, c.sageInk], warn: [t.bg("rose"), c.roseInk], sand: [t.bg("sand"), c.sandInk], blue: [t.bg("blue"), c.blueInk], muted: [c.line, c.muted] }[tone];
  return <View style={{ borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9, backgroundColor: bg }}><T size={11.5} weight="semibold" color={fg}>{children}</T></View>;
}
/** A soft square with an icon, used at the left of document, health and sitter rows. */
export function IconBox({ icon, tone, size = 34 }: { icon: string; tone?: string; size?: number }) {
  const t = useTone(), c = useColors();
  return <View style={{ width: size, height: size, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: tone ? t.bg(tone) : c.sageSoft }}><Ico n={icon} s={size * 0.5} color={tone ? t.solid(tone) : c.sageInk} /></View>;
}
export function GhostBtn({ label, onPress, icon, style }: { label: string; onPress: () => void; icon?: string; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[{ minHeight: 46, borderRadius: 999, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.surface, flexDirection: "row", gap: 8,
      alignItems: "center", justifyContent: "center", paddingHorizontal: 20 }, style]}>
      {icon ? <Ico n={icon} s={18} color={c.ink} /> : null}<T size={15} weight="semibold">{label}</T>
    </Pressable>
  );
}
/** The square tick box the web uses for routine steps, school forms and list items. */
export function Box({ on }: { on: boolean }) {
  const c = useColors();
  return <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 1.8, borderColor: on ? c.sage : c.faint, backgroundColor: on ? c.sage : "transparent", alignItems: "center", justifyContent: "center" }}>{on ? <Ico n="tick" s={12} sw={3.2} color={c.onSage} /> : null}</View>;
}

/** A phone number with a copy button (the web's ContactRow right side). Tapping the number calls it. */
export function PhoneCopy({ phone, name }: { phone: string; name: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <T size={14} onPress={() => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, "")}`)} style={{ fontVariant: ["tabular-nums"] }}>{phone}</T>
      <Pressable onPress={() => { Clipboard.setStringAsync(phone); Haptics.selectionAsync(); }} accessibilityRole="button" accessibilityLabel={`Copy ${name}'s number`} hitSlop={4}
        style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: c.line, alignItems: "center", justifyContent: "center", backgroundColor: c.surface }}>
        <Ico n="copy" s={15} color={c.ink} />
      </Pressable>
    </View>
  );
}
