// Hey Tribe: type a plan, list item, chore or note the way you'd say it, and add it in one tap.
// The same rules and the same /api/heytribe call as the web app (apps/web/src/tribe/ht.jsx).
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { SAMPLE, SITE } from "@/lib/config";
import { addDays, dowIdx, fromYmd, monthKey, nowMin, todayKey, ymd, DOW, MONTHS } from "@/lib/dates";
import { memberName } from "@/lib/family";
import { sectionFor } from "@/lib/grocery";
import { usePremium } from "@/lib/premium";
import { useSession } from "@/lib/session";
import { useCol, useFamily } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import type { Item, Member } from "@/lib/types";
import { fmtT } from "@/lib/today";
import { Face, Ico, Mark } from "./art";
import { T, useToast } from "./kit";
import { useColors } from "./theme";

let opener: (() => void) | null = null;
export const openHeyTribe = () => opener?.();

type Act =
  | { type: "event"; title: string; member: string; date: string; start: number; end: number; driver: string | null; repeat: "weekly" | null }
  | { type: "item"; text: string; list: string }
  | { type: "chore"; title: string; member: string; days: number[] }
  | { type: "note"; text: string };

const EX = ["Dentist for Leo next Tuesday at 3, Maria drives", "Add milk and diapers to the list", "Swim lessons every Saturday at 10", "Leo: feed the dog every day"];
const DOW_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const AI_KEY = "ht-ai-ok";
// a yes/no kept on this phone, like the web app's per-device choice
const aiChoice = () => { try { const v = localStorage.getItem(AI_KEY); return v === "yes" ? true : v === "no" ? false : null; } catch { return null; } };
const setAiChoice = (yes: boolean) => { try { localStorage.setItem(AI_KEY, yes ? "yes" : "no"); } catch { /* not kept */ } };

function parseDay(t: string) {
  const s = t.toLowerCase(), now = new Date();
  if (/\btomorrow\b/.test(s)) return { date: ymd(addDays(now, 1)), m: "tomorrow", repeat: false };
  const tt = s.match(/\btonight\b|\btoday\b/); if (tt) return { date: ymd(now), m: tt[0], repeat: false };
  const dm = s.match(/\b(?:(next|this|every)\s+)?(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\b/);
  if (dm) {
    const idx = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].findIndex(p => dm[2].startsWith(p));
    let diff = (idx - dowIdx(now) + 7) % 7; if (diff === 0 && dm[1] !== "every") diff = 7;
    return { date: ymd(addDays(now, diff)), m: dm[0], repeat: dm[1] === "every" };
  }
  return null;
}
function parseTime(t: string) {
  const m = t.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?=\b|\s|,|$)/i);
  if (!m) return null; let h = +m[1]; const mm = +(m[2] || 0); if (h > 23 || mm > 59) return null;
  const ap = (m[3] || "").toLowerCase(); if (ap.startsWith("p") && h < 12) h += 12; else if (ap.startsWith("a") && h === 12) h = 0; else if (!ap && h >= 1 && h <= 6) h += 12;
  if (!m[2] && !m[3] && !/\bat\s/i.test(m[0])) return null;
  return { min: h * 60 + mm, m: m[0] };
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function localParse(text: string, members: Member[], lists: string[], me: string): Act[] {
  const find = (w?: string) => { const x = String(w || "").toLowerCase(); return members.find(m => m.name.toLowerCase() === x) || members.find(m => x && m.name.toLowerCase().startsWith(x)); };
  const acts: Act[] = []; let rest = " " + text.trim() + " ";
  const lm = rest.match(/\b(?:and\s+)?(?:oh,?\s*(?:and\s*)?)?(?:add|put|get|buy)\s+(.+?)\s+(?:to|on)\s+(?:the\s+)?(?:(\w+)\s+)?list\b/i);
  if (lm) {
    const ln = (lm[2] && lists.find(n => n.toLowerCase() === lm[2].toLowerCase())) || "Groceries";
    lm[1].split(/,|\band\b|&/i).map(s => s.trim()).filter(Boolean).forEach(x => acts.push({ type: "item", text: x.replace(/^(some|a|an|more)\s+/i, ""), list: ln }));
    rest = rest.replace(lm[0], " ");
  }
  const cm = rest.match(/^\s*(\w+)\s*:\s*(.+?)(?:\s+every\s+day|\s+daily)?\s*$/i);
  if (cm && find(cm[1]) && !parseTime(cm[2]) && !parseDay(cm[2])) { acts.push({ type: "chore", title: cm[2].trim(), member: find(cm[1])!.id, days: [0, 1, 2, 3, 4, 5, 6] }); rest = ""; }
  rest = rest.replace(/^[\s,.;]+|[\s,.;]+$/g, "").replace(/^(oh,?\s*)?(and\s+)?/i, "");
  if (rest) {
    const day = parseDay(rest), time = parseTime(rest);
    if (day || time) {
      let drv: string | null = null; const dr = rest.match(/\b(\w+)\s+(?:drives|is driving|will drive|takes (?:him|her|them)|can drive)\b/i); if (dr && find(dr[1])) drv = find(dr[1])!.id;
      let who = "all"; const fm = rest.match(/\bfor\s+(\w+)/i);
      if (fm && find(fm[1])) who = find(fm[1])!.id;
      else { const any = members.find(m => new RegExp("\\b" + m.name.replace(/[^\w]/g, "") + "\\b", "i").test(rest) && m.id !== drv); if (any) who = any.id; }
      let title = rest.split(/\s+for\s+|\s+(?:at|on)\s+|,/i)[0];
      if (day) title = title.replace(new RegExp(esc(day.m), "i"), ""); if (time) title = title.replace(time.m, "");
      title = title.replace(/\b(next|this|every)\s*$/i, "").trim() || "Plan"; title = title.charAt(0).toUpperCase() + title.slice(1);
      const start = time ? time.min : 9 * 60;
      acts.push({ type: "event", title, member: who, date: day ? day.date : todayKey(), start, end: Math.min(start + 60, 1439), driver: drv, repeat: day?.repeat ? "weekly" : null });
    } else acts.push({ type: "note", text: rest.charAt(0).toUpperCase() + rest.slice(1) });
  }
  return clean(acts, members, lists, me);
}
function clean(raw: unknown, members: Member[], lists: string[], me: string): Act[] {
  const ids = new Set(members.map(m => m.id)), out: Act[] = [];
  const hm = (v: unknown) => typeof v === "number" ? v : (() => { const [h, m] = String(v || "").split(":").map(Number); return (h || 0) * 60 + (m || 0); })();
  (Array.isArray(raw) ? raw : []).slice(0, 12).forEach((a: any) => {
    if (!a || typeof a !== "object") return;
    if (a.type === "event" && a.title) {
      const start = hm(a.start), end = a.end ? hm(a.end) : start + 60;
      out.push({ type: "event", title: String(a.title).slice(0, 60), member: ids.has(a.member) ? a.member : "all", date: /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : todayKey(),
        start: Math.min(start, 1439), end: Math.min(Math.max(end, start + 15), 1439), driver: ids.has(a.driver) ? a.driver : null, repeat: a.repeat === "weekly" ? "weekly" : null });
    } else if (a.type === "item" && a.text) out.push({ type: "item", text: String(a.text).slice(0, 80), list: lists.includes(a.list) ? a.list : "Groceries" });
    else if (a.type === "chore" && a.title) out.push({ type: "chore", title: String(a.title).slice(0, 40), member: ids.has(a.member) ? a.member : me, days: Array.isArray(a.days) && a.days.length ? a.days.filter((d: number) => d >= 0 && d <= 6) : [0, 1, 2, 3, 4, 5, 6] });
    else if (a.type === "note" && a.text) out.push({ type: "note", text: String(a.text).slice(0, 140) });
  });
  return out;
}

type Stage = "" | "thinking" | "ask" | "limit" | "result";

/** Mounted once inside the family; the middle button and "Tell Hey Tribe something" open it. */
export function HeyTribeHost() {
  const c = useColors(), insets = useSafeAreaInsets(), fam = useFamily(), toast = useToast(), premium = usePremium();
  const { me, code, session } = useSession();
  const members = useCol<Member>("members"), items = useCol<Item>("items");
  const lists = [...new Set(["Groceries", "Costco", "Pharmacy", ...items.map(i => i.list || "Groceries")])];
  const [open, setOpen] = useState(false), [draft, setDraft] = useState(""), [stage, setStage] = useState<Stage>(""), [acts, setActs] = useState<Act[]>([]);
  const ctl = useRef<AbortController | null>(null), asked = useRef(""), aiOff = useRef(false);
  useEffect(() => { opener = () => { setDraft(""); setStage(""); setActs([]); setOpen(true); }; return () => { opener = null; }; }, []);
  const close = () => { ctl.current?.abort(); ctl.current = null; setOpen(false); };
  const usage = (fam.get("info", "usage") || {}) as { month?: string; ht?: number };

  async function understand(text: string, consent?: boolean) {
    text = text.trim(); if (!text) return;
    if (premium.limited && usage.month === monthKey(new Date()) && (usage.ht || 0) >= 10) return setStage("limit");
    setStage("thinking");
    let out: Act[] | null = null;
    const ok = consent ?? aiChoice();
    if (!aiOff.current && code !== SAMPLE && ok === null) { asked.current = text; return setStage("ask"); }
    if (!aiOff.current && code !== SAMPLE && ok && session) {
      ctl.current = new AbortController();
      const d = new Date(), tok = (await supabase.auth.getSession()).data.session?.access_token;
      const ctx = { code, dow: DOW_LONG[dowIdx(d)], today: todayKey(), time: `${String(Math.floor(nowMin() / 60)).padStart(2, "0")}:${String(nowMin() % 60).padStart(2, "0")}`,
        me: memberName(members, me), members: members.map(m => ({ id: m.id, name: m.name })), lists };
      try {
        const r = await fetch(`${SITE}/api/heytribe`, { method: "POST", signal: ctl.current.signal, headers: { "content-type": "application/json", authorization: "Bearer " + tok }, body: JSON.stringify({ text, ctx }) });
        if (r.status === 501 || r.status === 404) aiOff.current = true;
        else if (r.ok) out = clean((await r.json())?.actions, members, lists, me || "");
      } catch (e: any) { if (e?.name === "AbortError") return; }
      ctl.current = null;
    }
    if (!out || !out.length) out = localParse(text, members, lists, me || "");
    setActs(out); setStage("result");
  }
  function answer(yes: boolean) { setAiChoice(yes); understand(asked.current, yes); }
  async function commit() {
    const by = me || undefined, at = Date.now();
    for (const a of acts) {
      if (a.type === "event") await fam.set("events", null, { title: a.title, member: a.member, date: a.date, start: a.start, end: a.end, driver: a.driver, repeat: a.repeat, by });
      else if (a.type === "item") await fam.set("items", null, { text: a.text, list: a.list, section: sectionFor(a.text), by, checked: false, at });
      else if (a.type === "chore") await fam.set("chores", null, { title: a.title, member: a.member, days: a.days, done: {} });
      else await fam.set("notes", null, { text: a.text, by, tone: "white", at });
    }
    if (code !== SAMPLE) { const mk = monthKey(new Date()); await fam.set("info", "usage", { ...usage, month: mk, ht: (usage.month === mk ? usage.ht || 0 : 0) + 1 }).catch(() => {}); }
    close(); toast({ text: acts.length === 1 ? "Added" : `Added ${acts.length} things` });
  }
  const describe = (a: Act) => {
    if (a.type === "event") { const d = fromYmd(a.date); return { ic: "cal", who: a.member, head: a.title,
      sub: `${a.repeat ? "Every " + DOW_LONG[dowIdx(d)] : a.date === todayKey() ? "Today" : `${DOW[dowIdx(d)]} ${MONTHS[d.getMonth()]} ${d.getDate()}`}, ${fmtT(a.start)} · ${memberName(members, a.member)}${a.driver ? ", " + memberName(members, a.driver) + " drives" : ""}` }; }
    if (a.type === "item") return { ic: "cart", head: `${a.list}: ${a.text}`, sub: "Shopping list" };
    if (a.type === "chore") return { ic: "check", who: a.member, head: a.title, sub: `Chore for ${memberName(members, a.member)}` };
    return { ic: "note", head: a.text, sub: "Note on the fridge" };
  };
  const ink = "#FFFFFF", night = c.deep, faint = "rgba(255,255,255,0.75)";
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(20,27,31,0.32)" }} onPress={close} accessibilityLabel="Close" />
        <View style={{ backgroundColor: night, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%", paddingBottom: insets.bottom + 16 }}>
          <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.3)", marginTop: 8 }} />
          <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Mark w={28} body={ink} heart={night} /><T size={19} weight="bold" color={ink}>Hey Tribe</T></View>
              <Pressable onPress={close} hitSlop={10} accessibilityRole="button"><T size={14} color={faint}>Close</T></Pressable>
            </View>
            <T size={14} color={faint}>Type it the way you&apos;d say it. Plans, list items, chores or notes.</T>
            <TextInput value={draft} onChangeText={setDraft} multiline maxLength={400} autoFocus placeholder="Swim lessons for Leo Saturday at 10…" placeholderTextColor="rgba(255,255,255,0.5)"
              accessibilityLabel="What to add" style={{ minHeight: 96, color: ink, fontSize: 18, fontFamily: "AtkinsonHyperlegibleNext_500Medium", backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 16, padding: 14, textAlignVertical: "top" }} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {EX.map(t => <Pressable key={t} onPress={() => { setDraft(t); understand(t); }} style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 }}><T size={13} color={ink}>{t}</T></Pressable>)}
            </View>
            <NightBtn night={night} label="Understand this" onPress={() => understand(draft)} />
            <View accessibilityLiveRegion="polite">
              {stage === "thinking" ? <T size={20} weight="bold" color={faint}>Thinking…</T> : null}
              {stage === "limit" ? <View style={{ gap: 12 }}><T color={ink}>You&apos;ve used this month&apos;s 10 free quick adds. Premium makes Hey Tribe unlimited.</T><NightBtn night={night} label="Get Premium" onPress={() => { close(); router.push("/premium"); }} /></View> : null}
              {stage === "ask" ? <View style={{ gap: 10 }}>
                <T weight="semibold" color={ink}>Use AI to understand what you type?</T>
                <T size={14} color={faint} style={{ lineHeight: 21 }}>Hey Tribe can send what you type, the first names in your family and today&apos;s date to Anthropic, an AI company, to work out who, when and what. Anthropic doesn&apos;t use it to train its models. Without AI, HeyTribe uses a simpler built-in reader that stays on your phone.</T>
                <T size={14} color={faint} style={{ textDecorationLine: "underline" }} onPress={() => Linking.openURL(`${SITE}/privacy.html#ai`)}>How we handle this</T>
                <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}><NightBtn night={night} label="Allow" onPress={() => answer(true)} /><NightBtn night={night} ghost label="Don't use AI" onPress={() => answer(false)} /></View>
              </View> : null}
              {stage === "result" ? (acts.length ? <View style={{ gap: 10 }}>
                {acts.map((a, i) => { const x = describe(a); return (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 16, padding: 12 }}>
                    {x.who && x.who !== "all" ? <Face m={members.find(m => m.id === x.who)} size={34} /> : <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.sage, alignItems: "center", justifyContent: "center" }}><Ico n={x.ic} s={18} color="#fff" /></View>}
                    <View style={{ flex: 1 }}><T weight="semibold" color={ink}>{x.head}</T><T size={13} color={faint}>{x.sub}</T></View>
                  </View>); })}
                <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
                  <NightBtn night={night} grow label={`Add ${acts.length === 1 ? "it" : acts.length === 2 ? "both" : "all " + acts.length}`} onPress={commit} />
                  <NightBtn night={night} ghost label="Start over" onPress={() => { setDraft(""); setStage(""); setActs([]); }} />
                </View>
              </View> : <T color={faint}>I couldn&apos;t pick out a plan, list item or chore. Try naming a day and time, or “add … to the list”.</T>) : null}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function NightBtn({ label, onPress, ghost, grow, night }: { label: string; onPress: () => void; ghost?: boolean; grow?: boolean; night: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[{ minHeight: 50, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
      ghost ? { borderWidth: 1.5, borderColor: "rgba(255,255,255,0.35)" } : { backgroundColor: "#FFFFFF" }, grow && { flex: 1 }]}>
      <T size={16} weight="semibold" color={ghost ? "#FFFFFF" : night}>{label}</T>
    </Pressable>
  );
}
