// What the screens compute from the family's data: repeating plans, what needs attention, countdowns,
// the co-parenting schedule, the Today layout and the free-plan limits.
import { S, G, UI, fromYmd, ymd, addDays, dowIdx, daysIn, nowMin, todayKey, fromHHMM, fmtT, fmtDay, fmtDayW, rel, money,
  monthKey, dayDiff, memName, mem, meId, isParent, knownTribes, store } from "./core.js";

/* ---------- events ---------- */
export const REPEATS = [["","Just once"],["weekly","Every week"],["biweekly","Every 2 weeks"],["monthly","Every month"],["yearly","Every year"]];
export const repLabel = r => ({ weekly:"every week", biweekly:"every 2 weeks", monthly:"every month", yearly:"every year" })[r] || "";
export function occursOn(e, day){
  if(e.skip && e.skip[day]) return false;
  if(e.date === day) return true;
  if(e.endDate && e.date < day && day <= e.endDate) return true;
  if(!e.repeat || !e.date || e.date > day || (e.until && e.until < day)) return false;
  const a = fromYmd(e.date), b = fromYmd(day);
  if(e.repeat === "weekly") return dowIdx(a) === dowIdx(b);
  if(e.repeat === "biweekly") return dowIdx(a) === dowIdx(b) && Math.round((b - a) / 864e5 / 7) % 2 === 0;
  if(e.repeat === "monthly"){ const last = daysIn(b.getFullYear(), b.getMonth()); return b.getDate() === Math.min(a.getDate(), last); }
  if(e.repeat === "yearly") return a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  return false;
}
export function eventsOn(day){ return S.events.filter(e => occursOn(e, day)).sort((a,b)=>(b.allDay?1:0)-(a.allDay?1:0) || a.start-b.start); }
export function conflictFor(e, day){ if(!e.driver || e.allDay) return null; return eventsOn(day).find(o => o.id!==e.id && o.member===e.driver && o.start < e.end && o.end > e.start - 30) || null; }
export function nextFor(test, horizon=90){ const now = nowMin(), k = todayKey(); for(let i=0;i<=horizon;i++){ const day = ymd(addDays(new Date(), i)); const hit = eventsOn(day).find(e => !e.allDay && test(e) && (day!==k || e.start > now)); if(hit) return { e: hit, day }; } return null; }

/* ---------- smart layer ---------- */
export function medActive(m, day){ return (!m.start || m.start <= day) && (!m.until || m.until >= day); }
export function billState(b){
  const t = fromYmd(todayKey()), y = t.getFullYear(), m = t.getMonth();
  const dd = Math.min(Math.max(1, Number(b.dueDay)||1), daysIn(y,m)), due = new Date(y, m, dd), mk = monthKey(due);
  if(b.paid && b.paid[mk]){ const nd = new Date(y, m+1, Math.min(Number(b.dueDay)||1, daysIn(y, m+1))); return { paid:true, mk, date: ymd(nd), days: dayDiff(ymd(t), ymd(nd)) }; }
  return { paid:false, mk, date: ymd(due), days: dayDiff(ymd(t), ymd(due)) };
}
export function upkeepNext(u){ const k = todayKey(); if(!u.last) return { date:k, days:0 }; const d = fromYmd(u.last); d.setMonth(d.getMonth() + (Number(u.every)||3)); return { date: ymd(d), days: dayDiff(k, ymd(d)) }; }
export function subNext(s){ if(!s.renews) return null; const t = fromYmd(todayKey()); const d = fromYmd(s.renews); let guard = 0; while(d < t && guard++ < 400){ if(s.cycle === "yearly") d.setFullYear(d.getFullYear()+1); else d.setMonth(d.getMonth()+1); } return { date: ymd(d), days: dayDiff(ymd(t), ymd(d)) }; }
export function headsUpAccess(){ return isParent() ? G.LOGINS.filter(l => l.status === "pending").map(l => ({ tone:"sand", text: l.email + " asked to join the family" })) : []; }
export function headsUp(){
  const out = [], k = todayKey(), now = nowMin();
  S.meds.forEach(m => { if(!medActive(m,k)) return; (m.times||[]).forEach(t => { const tm = fromHHMM(t), g = m.log && m.log[k] && m.log[k][t]; if(!g && tm <= now + 90) out.push({ p: tm < now ? 1 : 2, tone:"blue", go:"health", who:m.member, text:`${m.name} for ${memName(m.member)} ${tm < now ? "was due at" : "due at"} ${fmtT(tm)}` }); }); });
  S.home.filter(b => b.kind==="bill" && !b.autopay).forEach(b => { const n = billState(b); if(!n.paid && n.days <= 5) out.push({ p: n.days < 0 ? 1 : 3, tone:"sand", go:"home", text:`${b.name}${b.amount ? " ("+money(b.amount)+")" : ""} ${n.days < 0 ? "is overdue" : "due "+rel(n.days)}` }); });
  S.school.filter(x => x.kind==="slip" && !x.done && x.due).forEach(x => { const d = dayDiff(k, x.due); if(d <= 4) out.push({ p: d < 0 ? 1 : 3, tone:"rose", go:"school", who:x.member, text:`Sign “${x.title}” ${d < 0 ? "(was due "+fmtDay(x.due)+")" : d===0 ? "today" : "by "+(d===1 ? "tomorrow" : fmtDayW(x.due))}` }); });
  S.home.filter(u => u.kind==="upkeep").forEach(u => { const n = upkeepNext(u); if(n.days <= 0) out.push({ p:4, tone:"olive", go:"home", text:`${u.name} ${n.days < 0 ? "is overdue" : "is due"}` }); });
  S.docs.filter(d => d.expires).forEach(d => { const n = dayDiff(k, d.expires); if(n <= 60) out.push({ p: n < 0 ? 2 : 4, tone:"rose", go:"docs", text:`${d.member && d.member!=="all" ? memName(d.member)+"'s " : ""}${d.title} ${n < 0 ? "expired "+fmtDay(d.expires) : "expires "+rel(n)}` }); });
  S.health.filter(r => r.next).forEach(r => { const n = dayDiff(k, r.next); if(n >= 0 && n <= 14) out.push({ p:5, tone:"blue", go:"health", who:r.member, text:`${memName(r.member)}: ${r.title} ${rel(n)}` }); });
  S.trips.forEach(t => { if(!t.start) return; const n = dayDiff(k, t.start); if(n >= 0 && n <= 10){ const pk = t.packing||[], done = pk.filter(x=>x.packed).length; out.push({ p:5, tone:"sage", go:"trip", trip:t.id, text:`${t.name} ${rel(n)}${pk.length ? ` · ${done} of ${pk.length} packed` : ""}` }); } });
  return out.sort((a,b)=>a.p-b.p);
}

/* ---------- countdowns ---------- */
export function cdNext(c){
  const k = todayKey();
  if(!c.date) return null;
  if(!c.yearly) return c.date;
  const d = fromYmd(c.date), t = fromYmd(k); let n = new Date(t.getFullYear(), d.getMonth(), d.getDate());
  if(n < t) n = new Date(t.getFullYear()+1, d.getMonth(), d.getDate());
  return ymd(n);
}
export function countdownsUpcoming(){ const k = todayKey(); return S.countdowns.map(c => { const d = cdNext(c); return d ? { c, d, n: dayDiff(k, d) } : null; }).filter(x => x && x.n >= 0).sort((a,b) => a.n - b.n); }

/* ---------- Today layout (each person picks their own) ---------- */
export const HSECS = [["attention","Needs attention","bell"],["countdowns","Counting down","clock"],["plans","Today's plans","cal"],["fridge","On the fridge","note"],["glance","At a glance","grid"]];
export const GPANELS = [["chores","Chores"],["dinner","Dinner"],["groceries","Groceries"],["meds","Meds today"],["bills","Bills to pay"],["routines","Routines"],["baby","Baby log"],["school","School forms"]];
export function layoutOf(){
  const L = (mem(meId())||{}).layout || {}, known = HSECS.map(x=>x[0]);
  const order = (Array.isArray(L.order)?L.order:[]).filter(k=>known.includes(k)); known.forEach(k => { if(!order.includes(k)) order.push(k); });
  const arr = a => Array.isArray(a) ? a.filter(x=>typeof x==="string") : [];
  return { order, hidden: arr(L.hidden), panels: arr(L.panels), brief: L.brief !== false };
}

/* ---------- co-parenting schedule: who the kids are with each day ---------- */
export const CUSTODY = [["week","Week on, week off"],["223","2-2-3"],["2255","2-2-5-5"],["weekend","Every other weekend"]];
export function custodyOn(day){
  const c = S.custody; if(!c || !c.a || !c.b || !c.start || !c.pattern) return null;
  const n = Math.floor((fromYmd(day) - fromYmd(c.start)) / 864e5), i = ((n % 14) + 14) % 14, wk = Math.floor(n / 7), d = dowIdx(fromYmd(day));
  let a = true;
  if(c.pattern === "week") a = ((wk % 2) + 2) % 2 === 0;
  else if(c.pattern === "223") a = [0,1,4,5,6,9,10].includes(i);
  else if(c.pattern === "2255") a = i < 2 || (i >= 4 && i < 9);
  else if(c.pattern === "weekend") a = !(((wk % 2) + 2) % 2 === 0 && d >= 4);
  return a ? c.a : c.b;
}
export function custodyLine(day){
  const who = custodyOn(day); if(!who) return "";
  const tmr = custodyOn(ymd(addDays(fromYmd(day), 1)));
  return `Kids are with ${memName(who)}${tmr && tmr !== who ? `, switching to ${memName(tmr)} tomorrow${S.custody.handoff ? " at " + fmtT(fromHHMM(S.custody.handoff)) : ""}` : ""}.`;
}

/* ---------- plan and billing: limits only apply once checkout is switched on ---------- */
export const premium = () => G.TRIBE === "SAMPLE" || !G.PLAN || ["active","comped","past_due"].includes(G.PLAN.status) || (G.PLAN.status === "trialing" && new Date(G.PLAN.trial_ends_at) > new Date());
export const limited = () => G.BILLING && !premium();
export function trialDays(){ return G.PLAN && G.PLAN.trial_ends_at ? Math.ceil((new Date(G.PLAN.trial_ends_at) - Date.now()) / 864e5) : 0; }
/* Premium is $4.99 a month or $39.99 a year */
export const yearlyOn = () => G.YEARLY_WEB;
export const planPrice = k => k === "year" ? "$39.99" : "$4.99";
export const yearSave = () => Math.round((1 - 39.99 / (4.99 * 12)) * 100);
export const priceSentence = () => `Premium is ${planPrice("month")} a month${yearlyOn() ? ` or ${planPrice("year")} a year` : ""} for the whole tribe. Cancel anytime.`;
/* what a free tribe can add (existing records always stay; this only stops new ones) */
export const FREE_ADD = {
  countdown: () => [S.countdowns.length < 3, "Free tribes can count down to 3 big days at a time. Premium makes it unlimited, with yearly repeats."],
  bill: () => [S.home.filter(h => h.kind === "bill").length < 5, "Free tribes can track 5 bills. Premium makes it unlimited."],
  upkeep: () => [false, "Home upkeep reminders are a Premium extra."],
  sub: () => [false, "Tracking subscriptions is a Premium extra."],
  doc: () => [S.docs.length < 10, "Free tribes can keep 10 documents. Premium makes it unlimited, with a photo or PDF of each."],
  contact: () => [S.contacts.length < 15, "Free tribes can keep 15 contacts. Premium makes it unlimited."],
  trip: () => [!S.trips.some(t => (t.end || t.start || "9999") >= ymd(new Date())), "Free tribes can plan one upcoming trip at a time. Premium makes it unlimited."]
};
export const otherTribes = () => knownTribes().filter(t => t.code !== "SAMPLE");
export const setupHidden = () => !!store.get("ht-setup-hide-" + G.TRIBE);
