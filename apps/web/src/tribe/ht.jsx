// Hey Tribe: type a plan, list item, chore or note the way you'd say it, and add it in one tap.
import { useEffect, useRef } from "react";
import { S, G, UI, render, openSheet, closeSheet, toast, onSheetClose, store, mem, meId, memName, todayKey, nowMin, ymd, addDays,
  dowIdx, fromYmd, fromHHMM, toHHMM, fmtT, monthKey, DOW, DOW_LONG, MONTHS, aiUnderstand } from "./core.js";
import { Ico, Mark, WhoFace } from "./ui.jsx";
import { limited } from "./logic.js";
import { listNames, sectionFor } from "./views/Plan.jsx";
import { W } from "./write.js";

// what the sheet shows below the box: nothing, "limit", "thinking", "ask", or the result
export const HT = { stage: "", acts: null, text: "", asked: "", ctl: null, draft: "", ai: true };
const EX = ["Dentist for Leo next Tuesday at 3, Maria drives", "Add milk and diapers to the list", "Swim lessons every Saturday at 10", "Leo: feed the dog every day"];
const night = { background: "var(--night-ink)", color: "var(--night-a)" };

function HtSheet() {
  const ta = useRef(null);
  useEffect(() => { if (HT.focus && ta.current) { ta.current.focus(); HT.focus = false; } });
  return <div className="col" style={{ gap: 16 }}>
    <div className="between"><div className="row" style={{ gap: 8 }}><Mark w={28} body="var(--night-ink)" heart="var(--night-b)" /><span className="ht-word" style={{ fontSize: 19 }}>Hey Tribe</span></div><button className="small" style={{ color: "rgba(255,255,255,.75)" }} data-act="close">Close</button></div>
    <form data-form="ht" className="col" style={{ gap: 12 }}><label htmlFor="ht-text" className="small" style={{ color: "rgba(255,255,255,.75)" }}>Type it the way you'd say it. Plans, list items, chores or notes.</label>
      <textarea id="ht-text" name="text" className="ht-input" maxLength={400} placeholder="Swim lessons for Leo Saturday at 10…" autoFocus ref={ta} value={HT.draft} onChange={e => { HT.draft = e.target.value; render(); }}></textarea>
      <div className="chips">{EX.map(t => <button key={t} type="button" className="ht-chip" data-ex={t} onClick={() => { HT.draft = t; htUnderstand(t); }}>{t}</button>)}</div>
      <button className="btn" style={night}>Understand this</button></form>
    <div id="ht-out" aria-live="polite"><HtOut /></div></div>;
}
function HtOut() {
  if (HT.stage === "limit") return <><p style={{ opacity: .9, margin: "6px 0" }}>You've used this month's 10 free quick adds. Premium makes Hey Tribe unlimited.</p><button className="btn" style={{ ...night, marginTop: 8 }} data-act="upgrade">Get Premium</button></>;
  if (HT.stage === "thinking") return <p className="serif" style={{ fontSize: 20, opacity: .75, margin: "6px 0" }}>Thinking…</p>;
  if (HT.stage === "ask") return <div className="col" style={{ gap: 10, margin: "6px 0" }}><p style={{ margin: 0, fontWeight: 600 }}>Use AI to understand what you type?</p><p style={{ margin: 0, opacity: .85, lineHeight: 1.5 }}>Hey Tribe can send what you type, the first names in your family and today's date to Anthropic, an AI company, to work out who, when and what. Anthropic doesn't use it to train its models. Without AI, HeyTribe uses a simpler built-in reader that stays on your phone.</p><a href="/privacy.html#ai" target="_blank" rel="noopener" style={{ color: "inherit", textDecoration: "underline", opacity: .85 }}>How we handle this</a><div className="row" style={{ gap: 10, flexWrap: "wrap" }}><button className="btn" style={night} data-act="ai-yes">Allow</button><button className="btn" style={{ border: "1.5px solid rgba(255,255,255,.3)", background: "transparent", color: "inherit" }} data-act="ai-no">Don't use AI</button></div></div>;
  if (HT.stage !== "result") return null;
  const acts = HT.acts || [];
  if (!acts.length) return <p style={{ opacity: .85 }}>I couldn't pick out a plan, list item or chore. Try naming a day and time, or “add … to the list”.</p>;
  return <>
    <div className="ht-quote">“{highlight(HT.text, acts)}”</div>
    <div className="col" style={{ gap: 10, marginTop: 18 }}>{acts.map((a, i) => { const x = describe(a); return <div key={i} className="ht-card">{x.who ? <WhoFace id={x.who} size={34} /> : <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--sage)", color: "var(--on-sage)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Ico n={x.ic} s={17} /></span>}<span className="col grow"><span style={{ fontWeight: 500 }}>{x.head}</span><span style={{ fontSize: 13, opacity: .75 }}>{x.sub}</span></span></div>; })}</div>
    <div className="row" style={{ gap: 10, marginTop: 16 }}><button className="btn grow" style={night} data-act="ht-commit">Add {acts.length === 1 ? "it" : acts.length === 2 ? "both" : "all " + acts.length}</button><button className="btn" style={{ border: "1.5px solid rgba(255,255,255,.35)" }} data-act="ht-reset">Start over</button></div>
  </>;
}
export function htSheet() {
  Object.assign(HT, { stage: "", acts: null, text: "", draft: "" });
  openSheet(() => <HtSheet />, { night: true, tag: "ht" });
  onSheetClose(() => { if (HT.ctl) { HT.ctl.abort(); HT.ctl = null; } });
}
export function htReset() { Object.assign(HT, { stage: "", acts: null, draft: "", focus: true }); render(); }

function findMember(word) { const w = String(word || "").toLowerCase(); return S.members.find(m => m.name.toLowerCase() === w) || S.members.find(m => w && m.name.toLowerCase().startsWith(w)); }
function parseDay(t) {
  const s = t.toLowerCase(), now = new Date();
  if (/\btomorrow\b/.test(s)) return { date: ymd(addDays(now, 1)), m: s.match(/\btomorrow\b/)[0] };
  if (/\btonight\b|\btoday\b/.test(s)) return { date: ymd(now), m: s.match(/\btonight\b|\btoday\b/)[0] };
  const dm = s.match(/\b(?:(next|this|every)\s+)?(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\b/);
  if (dm) { const idx = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].findIndex(p => dm[2].startsWith(p)); let diff = (idx - dowIdx(now) + 7) % 7; if (diff === 0 && dm[1] !== "every") diff = 7; return { date: ymd(addDays(now, diff)), m: dm[0], repeat: dm[1] === "every" }; }
  return null;
}
function parseTime(t) {
  const m = t.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?=\b|\s|,|$)/i);
  if (!m) return null; let h = +m[1], mm = +(m[2] || 0); if (h > 23 || mm > 59) return null;
  const ap = (m[3] || "").toLowerCase(); if (ap.startsWith("p") && h < 12) h += 12; else if (ap.startsWith("a") && h === 12) h = 0; else if (!ap && h >= 1 && h <= 6) h += 12;
  if (!m[2] && !m[3] && !/\bat\s/i.test(m[0])) return null;
  return { min: h * 60 + mm, m: m[0] };
}
export function localParse(text) {
  const actions = []; let rest = " " + text.trim() + " ";
  const lm = rest.match(/\b(?:and\s+)?(?:oh,?\s*(?:and\s*)?)?(?:add|put|get|buy)\s+(.+?)\s+(?:to|on)\s+(?:the\s+)?(?:(\w+)\s+)?list\b/i);
  if (lm) { const ln = lm[2] && listNames().find(n => n.toLowerCase() === lm[2].toLowerCase()) || "Groceries";
    lm[1].split(/,|\band\b|&/i).map(s => s.trim()).filter(Boolean).forEach(x => actions.push({ type: "item", text: x.replace(/^(some|a|an|more)\s+/i, ""), list: ln }));
    rest = rest.replace(lm[0], " "); }
  const cm = rest.match(/^\s*(\w+)\s*:\s*(.+?)(?:\s+every\s+day|\s+daily)?\s*$/i);
  if (cm && findMember(cm[1]) && !parseTime(cm[2]) && !parseDay(cm[2])) { actions.push({ type: "chore", title: cm[2].trim(), member: findMember(cm[1]).id, days: [0, 1, 2, 3, 4, 5, 6] }); rest = ""; }
  rest = rest.replace(/^[\s,.;]+|[\s,.;]+$/g, "").replace(/^(oh,?\s*)?(and\s+)?/i, "");
  if (rest) {
    const day = parseDay(rest), time = parseTime(rest);
    if (day || time) {
      let drv = null; const dr = rest.match(/\b(\w+)\s+(?:drives|is driving|will drive|takes (?:him|her|them)|can drive)\b/i); if (dr && findMember(dr[1])) drv = findMember(dr[1]).id;
      let who = "all"; const fm = rest.match(/\bfor\s+(\w+)/i); if (fm && findMember(fm[1])) who = findMember(fm[1]).id; else { const any = S.members.find(m => new RegExp("\\b" + m.name.replace(/[^\w]/g, "") + "\\b", "i").test(rest) && m.id !== drv); if (any) who = any.id; }
      let title = rest.split(/\s+for\s+|\s+(?:at|on)\s+|,/i)[0]; if (day) title = title.replace(new RegExp(day.m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), ""); if (time) title = title.replace(time.m, "");
      title = title.replace(/\b(next|this|every)\s*$/i, "").trim() || "Plan"; title = title.charAt(0).toUpperCase() + title.slice(1);
      const start = time ? time.min : 9 * 60;
      actions.push({ type: "event", title, member: who, date: day ? day.date : todayKey(), start, end: Math.min(start + 60, 1439), driver: drv, repeat: day && day.repeat ? "weekly" : null });
    } else actions.push({ type: "note", text: rest.charAt(0).toUpperCase() + rest.slice(1) });
  }
  return actions;
}
export function cleanActions(raw) {
  const out = []; const ids = new Set(S.members.map(m => m.id));
  (Array.isArray(raw) ? raw : []).slice(0, 12).forEach(a => {
    if (!a || typeof a !== "object") return;
    if (a.type === "event" && a.title) { const start = typeof a.start === "number" ? a.start : fromHHMM(a.start), end = typeof a.end === "number" ? a.end : (a.end ? fromHHMM(a.end) : start + 60);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : todayKey();
      out.push({ type: "event", title: String(a.title).slice(0, 60), member: ids.has(a.member) ? a.member : "all", date, start: Math.min(start, 1439), end: Math.min(Math.max(end, start + 15), 1439), driver: ids.has(a.driver) ? a.driver : null, repeat: a.repeat === "weekly" ? "weekly" : null }); }
    else if (a.type === "item" && a.text) out.push({ type: "item", text: String(a.text).slice(0, 80), list: listNames().includes(a.list) ? a.list : "Groceries" });
    else if (a.type === "chore" && a.title) out.push({ type: "chore", title: String(a.title).slice(0, 40), member: ids.has(a.member) ? a.member : meId(), days: Array.isArray(a.days) && a.days.length ? a.days.filter(d => d >= 0 && d <= 6) : [0, 1, 2, 3, 4, 5, 6] });
    else if (a.type === "note" && a.text) out.push({ type: "note", text: String(a.text).slice(0, 140) });
  });
  return out;
}
function highlight(text, acts) {
  const marks = [];
  const add = (phrase, cls) => { if (!phrase) return; const i = text.toLowerCase().indexOf(String(phrase).toLowerCase()); if (i >= 0 && !marks.some(m => i < m.e && i + phrase.length > m.s)) marks.push({ s: i, e: i + phrase.length, c: cls }); };
  S.members.forEach(m => add(m.name, "p"));
  acts.filter(a => a.type === "item").forEach(a => add(a.text, "i"));
  const d = parseDay(text); if (d) add(text.substr(text.toLowerCase().indexOf(d.m), d.m.length), "t");
  const t = parseTime(text); if (t) add(t.m.trim(), "t");
  marks.sort((a, b) => a.s - b.s); const out = []; let p = 0;
  marks.forEach((m, i) => { out.push(text.slice(p, m.s), <span key={i} className={"mk " + m.c}>{text.slice(m.s, m.e)}</span>); p = m.e; });
  out.push(text.slice(p));
  return out;
}
function describe(a) {
  if (a.type === "event") { const d = fromYmd(a.date); return { ic: "cal", who: a.member, head: a.title, sub: `${a.repeat === "weekly" ? "Every " + DOW_LONG[dowIdx(d)] : (a.date === todayKey() ? "Today" : DOW[dowIdx(d)] + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate())}, ${fmtT(a.start)} · ${memName(a.member)}${a.driver ? " · " + memName(a.driver) + " drives" : ""}` }; }
  if (a.type === "item") return { ic: "cart", head: `${a.list}: ${a.text}`, sub: "Shopping list" };
  if (a.type === "chore") return { ic: "check", who: a.member, head: a.title, sub: `Chore for ${memName(a.member)}` };
  return { ic: "note", head: a.text, sub: "Note on the fridge" };
}
/* Hey Tribe AI: ask once before any text goes to the AI provider. "yes" / "no" per device. */
export const aiConsent = () => { const v = store.get("ht-ai-ok"); return v === "yes" ? true : v === "no" ? false : null; };
export async function htUnderstand(text) {
  if (!G.sheet || G.sheet.tag !== "ht") return;
  if (limited()) {
    const u = S.usage || {};
    if (u.month === monthKey(new Date()) && (u.ht || 0) >= 10) { HT.stage = "limit"; render(); return; }
  }
  HT.stage = "thinking"; render();
  let acts = null;
  if (HT.ai && G.TRIBE !== "SAMPLE" && aiConsent() === null) { HT.asked = text; HT.stage = "ask"; render(); return; }
  if (HT.ai && G.TRIBE !== "SAMPLE" && aiConsent() === true) {
    HT.ctl = new AbortController();
    const d = new Date();
    const ctx = { code: G.TRIBE, dow: DOW_LONG[dowIdx(d)], today: todayKey(), time: toHHMM(nowMin()), me: memName(meId()), members: S.members.map(m => ({ id: m.id, name: m.name })), lists: listNames() };
    try { const r = await aiUnderstand(text, ctx, HT.ctl.signal); acts = cleanActions(r && r.actions); }
    catch (e) { if (e && e.name === "AbortError") return; if (e && e.code === "sampling_disabled") HT.ai = false; acts = null; }
    HT.ctl = null;
  }
  if (!acts || !acts.length) acts = cleanActions(localParse(text));
  if (!G.sheet || G.sheet.tag !== "ht") return;
  HT.acts = acts; HT.text = text; HT.stage = "result"; render();
}
export function htAnswer(yes) {
  store.set("ht-ai-ok", yes ? "yes" : "no");
  if (HT.asked) { const t = HT.asked; HT.asked = ""; htUnderstand(t); } else render();
}
export async function htCommit() {
  const acts = HT.acts || []; if (!G.db || !acts.length) return;
  const by = meId(), at = Date.now();
  for (const a of acts) {
    if (a.type === "event") await W.add("events", { title: a.title, member: a.member, date: a.date, start: a.start, end: a.end, driver: a.driver || null, repeat: a.repeat || null, by });
    else if (a.type === "item") await W.add("items", { text: a.text, list: a.list, section: sectionFor(a.text), by, checked: false, at });
    else if (a.type === "chore") await W.add("chores", { title: a.title, member: a.member, days: a.days, done: {} });
    else if (a.type === "note") await W.add("notes", { text: a.text, by, tone: "white", at });
  }
  closeSheet(); toast(acts.length === 1 ? "Added" : "Added " + acts.length + " things");
  if (G.TRIBE !== "SAMPLE") { const mk = monthKey(new Date()), u = S.usage || {}; W.set("info/usage", { month: mk, ht: (u.month === mk ? (u.ht || 0) : 0) + 1 }); }
}
