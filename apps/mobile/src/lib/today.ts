// The Today screen's "Needs attention" list and bill dates, the same rules as the web app (apps/web/src/tribe/logic.js).
import { addDays, dayDiff, daysIn, fromYmd, monthKey, MONTHS, DOW, dowIdx, nowMin, todayKey, ymd } from "./dates";
import { memberName } from "./family";
import type { Doc, Health, Home, Med, Member, School, Trip } from "./types";

export const rel = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n < 0 ? `${-n} days ago` : `in ${n} days`);
export const fmtDay = (k: string) => { if (!k) return ""; const d = fromYmd(k); return `${MONTHS[d.getMonth()]} ${d.getDate()}${d.getFullYear() !== new Date().getFullYear() ? ", " + d.getFullYear() : ""}`; };
export const fmtDayW = (k: string) => (k ? `${DOW[dowIdx(fromYmd(k))]}, ${fmtDay(k)}` : "");
/** "8am", "6:30pm": the web app's short time. */
export const fmtT = (m: number) => { m = Number(m) || 0; let h = Math.floor(m / 60); const mm = m % 60, ap = h >= 12 && h < 24 ? "pm" : "am"; h = h % 12 || 12; return h + (mm ? ":" + String(mm).padStart(2, "0") : "") + ap; };
export const money = (n: number) => { const v = Number(n) || 0; return "$" + v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
export const hhmm = (t: string) => { const [h, m] = String(t).split(":").map(Number); return (h || 0) * 60 + (m || 0); };
export const medActive = (m: Med, day: string) => (!m.start || m.start <= day) && (!m.until || m.until >= day);

export function billState(b: Home) {
  const t = fromYmd(todayKey()), y = t.getFullYear(), m = t.getMonth();
  const dd = Math.min(Math.max(1, Number(b.dueDay) || 1), daysIn(y, m)), due = new Date(y, m, dd), mk = monthKey(due);
  if (b.paid && b.paid[mk]) {
    const nd = new Date(y, m + 1, Math.min(Number(b.dueDay) || 1, daysIn(y, m + 1)));
    return { paid: true, mk, date: ymd(nd), days: dayDiff(ymd(t), ymd(nd)) };
  }
  return { paid: false, mk, date: ymd(due), days: dayDiff(ymd(t), ymd(due)) };
}
export function upkeepNext(u: Home) {
  const k = todayKey(); if (!u.last) return { date: k, days: 0 };
  const d = fromYmd(u.last); d.setMonth(d.getMonth() + (Number(u.every) || 3));
  return { date: ymd(d), days: dayDiff(k, ymd(d)) };
}

export type Tone = "blue" | "sand" | "rose" | "olive" | "sage";
export type Heads = { p: number; tone: Tone; text: string; go: "health" | "home" | "school" | "docs" | "trip"; trip?: string };

export function headsUp(d: { members: Member[]; meds: Med[]; home: Home[]; school: School[]; docs: Doc[]; health: Health[]; trips: Trip[] }): Heads[] {
  const out: Heads[] = [], k = todayKey(), now = nowMin(), name = (id?: string) => memberName(d.members, id);
  d.meds.forEach(m => {
    if (!medActive(m, k)) return;
    (m.times || []).forEach(t => {
      const tm = hhmm(t), given = m.log?.[k]?.[t];
      if (!given && tm <= now + 90) out.push({ p: tm < now ? 1 : 2, tone: "blue", go: "health", text: `${m.name} for ${name(m.member)} ${tm < now ? "was due at" : "is due at"} ${fmtT(tm)}` });
    });
  });
  d.home.filter(b => b.kind === "bill" && !b.autopay).forEach(b => {
    const n = billState(b);
    if (!n.paid && n.days <= 5) out.push({ p: n.days < 0 ? 1 : 3, tone: "sand", go: "home", text: `${b.name}${b.amount ? " (" + money(b.amount) + ")" : ""} ${n.days < 0 ? "is overdue" : "due " + rel(n.days)}` });
  });
  d.school.filter(x => x.kind === "slip" && !x.done && x.due).forEach(x => {
    const n = dayDiff(k, x.due!);
    if (n <= 4) out.push({ p: n < 0 ? 1 : 3, tone: "rose", go: "school", text: `Sign “${x.title}” ${n < 0 ? "(was due " + fmtDay(x.due!) + ")" : n === 0 ? "today" : "by " + (n === 1 ? "tomorrow" : fmtDay(x.due!))}` });
  });
  d.home.filter(u => u.kind === "upkeep").forEach(u => { const n = upkeepNext(u); if (n.days <= 0) out.push({ p: 4, tone: "olive", go: "home", text: `${u.name} ${n.days < 0 ? "is overdue" : "is due"}` }); });
  d.docs.filter(x => x.expires).forEach(x => {
    const n = dayDiff(k, x.expires!);
    if (n <= 60) out.push({ p: n < 0 ? 2 : 4, tone: "rose", go: "docs", text: `${x.member && x.member !== "all" ? name(x.member) + "'s " : ""}${x.title} ${n < 0 ? "expired " + fmtDay(x.expires!) : "expires " + rel(n)}` });
  });
  d.health.filter(r => r.next).forEach(r => { const n = dayDiff(k, r.next!); if (n >= 0 && n <= 14) out.push({ p: 5, tone: "blue", go: "health", text: `${name(r.member)}: ${r.title} ${rel(n)}` }); });
  d.trips.forEach(t => {
    if (!t.start) return;
    const n = dayDiff(k, t.start);
    if (n >= 0 && n <= 10) { const pk = t.packing || [], done = pk.filter(x => x.packed).length; out.push({ p: 5, tone: "sage", go: "trip", trip: t.id, text: `${t.name} ${rel(n)}${pk.length ? ` · ${done} of ${pk.length} packed` : ""}` }); }
  });
  return out.sort((a, b) => a.p - b.p);
}
export const tomorrowKey = () => ymd(addDays(new Date(), 1));
export function subNext(x: Home) {
  if (!x.renews) return null;
  const t = fromYmd(todayKey()), d = fromYmd(x.renews); let guard = 0;
  while (d < t && guard++ < 400) { if (x.cycle === "yearly") d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); }
  return { date: ymd(d), days: dayDiff(ymd(t), ymd(d)) };
}
