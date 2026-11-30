// Baby log, health, school, sitter sheet, home and bills, documents, trips and contacts.
import { S, G, UI, mem, meId, memName, sorted, todayKey, nowMin, dowIdx, fmtT, fmtDay, fmtDayW, rel, money, ymd, monday,
  fromYmd, fromHHMM, dayDiff, MONTHS, DOW, DOW_LONG, babyMember, kids, pickWho, fileUrl } from "../core.js";
import { Ico, Face, PageHead, AddBtn, SecHead, PersonChips, StrikeIf, Tick } from "../ui.jsx";
import { nextFor, medActive, billState, upkeepNext, subNext } from "../logic.js";
import { babyEntries } from "./Today.jsx";
import { isDesk } from "../desk.jsx";

const Empty14 = ({ children }) => <div className="small" style={{ padding: "14px 0" }}>{children}</div>;
const gridIf = n => "col" + (isDesk() && n > 1 ? " cardgrid" : "");

/* ---------- baby ---------- */
export function Baby() {
  const b = babyMember();
  if (!b) return <><PageHead title="Baby log" /><div className="empty" style={{ marginTop: 20 }}><span className="hand">no little one yet</span>Add a family member with the baby look to start logging feeds, sleep and diapers.<div style={{ marginTop: 12 }}><button className="btn primary" data-act="member-new">Add a baby</button></div></div></>;
  const E = babyEntries(), now = nowMin();
  const C = 140, R = 104, pt = (min, r) => { const a = (min / 1440) * 2 * Math.PI - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const f1 = n => n.toFixed(1);
  const arc = (a, b2, r, key) => { b2 = Math.min(b2, 1439.5); if (b2 - a < 4) b2 = a + 4; const [x1, y1] = pt(a, r), [x2, y2] = pt(b2, r); return <path key={key} d={`M${f1(x1)} ${f1(y1)} A${r} ${r} 0 ${(b2 - a) > 720 ? 1 : 0} 1 ${f1(x2)} ${f1(y2)}`} fill="none" style={{ stroke: "var(--olive)" }} strokeWidth="18" strokeLinecap="round" />; };
  const ring = [<circle key="base" cx={C} cy={C} r={R} fill="none" style={{ stroke: "var(--line)" }} strokeWidth="18" />];
  let sleepMin = 0, feeds = 0, diapers = 0;
  E.forEach((e, i) => {
    if (e.kind === "sleep") { const end = e.end == null ? now : e.end; sleepMin += Math.max(0, end - e.at); ring.push(arc(e.at, end, R, "s" + i)); }
    if (e.kind === "feed") { feeds++; const [x, y] = pt(e.at, R + 26); ring.push(<circle key={"f" + i} cx={f1(x)} cy={f1(y)} r="6" style={{ fill: "var(--blue)" }} />); }
    if (e.kind === "diaper") { diapers++; const [x1, y1] = pt(e.at, R - 18), [x2, y2] = pt(e.at, R - 29); ring.push(<line key={"d" + i} x1={f1(x1)} y1={f1(y1)} x2={f1(x2)} y2={f1(y2)} style={{ stroke: "var(--sand)" }} strokeWidth="4" strokeLinecap="round" />); }
  });
  [[0, "12a"], [720, "12p"]].forEach(([m, l]) => { const [x, y] = pt(m, R - 38); ring.push(<text key={l} x={f1(x)} y={f1(y + 4)} textAnchor="middle" fontSize="11" style={{ fill: "var(--muted)" }} fontFamily="Outfit, sans-serif">{l}</text>); });
  const [nx, ny] = pt(now, R + 12); ring.push(<circle key="now" cx={f1(nx)} cy={f1(ny)} r="5.5" style={{ fill: "var(--rose)" }} />);
  const lastFeed = E.filter(e => e.kind === "feed").sort((a, c) => c.at - a.at)[0];
  const ago = lastFeed ? Math.max(0, now - lastFeed.at) : null;
  const sleeping = E.find(e => e.kind === "sleep" && e.end == null);
  const nx2 = nextFor(e => e.member === b.id);
  const fmtDur = m => m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
  const log = E.slice().sort((a, c) => c.at - a.at).map(e => {
    const meta = { feed: ["bottle", "Feed", "var(--blue)", "var(--m-blue-bg)"], sleep: ["moon", e.end == null ? "Sleeping now" : "Sleep · " + fmtDur(e.end - e.at), "var(--olive)", "var(--m-olive-bg)"], diaper: ["drop", "Diaper", "var(--sand)", "var(--m-sand-bg)"] }[e.kind];
    return <div key={e.id} className="lrow"><span className="lic" style={{ background: meta[3], color: meta[2] }}><Ico n={meta[0]} s={18} /></span><span className="col grow"><span style={{ fontWeight: 500 }}>{meta[1]}</span><span className="small">{fmtT(e.at)}{e.end != null && e.kind === "sleep" ? " – " + fmtT(e.end) : ""} · {memName(e.by)}</span></span><button className="iconbtn" style={{ width: 34, height: 34, border: 0, color: "var(--faint)" }} data-act="baby-del" data-id={e.id} aria-label="Remove this entry"><Ico n="x" s={16} sw={2} /></button></div>;
  });
  const dot = (round, bg) => <i style={{ width: 10, height: 10, borderRadius: round ? "50%" : 3, background: bg }}></i>;
  return <>
    <div className="between"><div className="row"><Face m={b} size={48} /><div className="col"><h1 className="title" style={{ fontSize: 32 }}>{b.name}</h1><span className="small">Baby log · today</span></div></div></div>
    <div style={{ position: "relative", width: 280, maxWidth: "100%", aspectRatio: 1, margin: "10px auto 0" }}>
      <svg viewBox="0 0 280 280" width="100%" height="100%" role="img" aria-label="Today's sleep, feeds and diapers on a 24-hour clock">{ring}</svg>
      <div className="col" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <span className="eyebrow">{sleeping ? "Asleep for" : "Last fed"}</span>
        <span className="serif tabular" style={{ fontSize: 36, lineHeight: 1.1 }}>{sleeping ? fmtDur(now - sleeping.at) : ago == null ? "—" : fmtDur(ago) + " ago"}</span>
        <span className="small">{sleeping ? "since " + fmtT(sleeping.at) : lastFeed ? fmtT(lastFeed.at) + " · " + memName(lastFeed.by) : "no feeds logged"}</span>
      </div>
    </div>
    <div className="row" style={{ justifyContent: "center", gap: 14, flexWrap: "wrap", marginTop: 4 }}>
      <span className="row small" style={{ gap: 6 }}>{dot(false, "var(--olive)")}Sleep {fmtDur(sleepMin)}</span>
      <span className="row small" style={{ gap: 6 }}>{dot(true, "var(--blue)")}Feeds {feeds}</span>
      <span className="row small" style={{ gap: 6 }}>{dot(false, "var(--sand)")}Diapers {diapers}</span>
    </div>
    <div className="row" style={{ gap: 10, marginTop: 18 }}>
      <button className="logbtn" data-act="baby-log" data-kind="feed"><span className="ic" style={{ background: "var(--m-blue-bg)", color: "var(--blue)" }}><Ico n="bottle" s={22} /></span>Feed</button>
      <button className={"logbtn " + (sleeping ? "active" : "")} data-act="baby-log" data-kind="sleep"><span className="ic" style={{ background: "var(--m-olive-bg)", color: "var(--olive)" }}><Ico n={sleeping ? "clock" : "moon"} s={22} /></span>{sleeping ? "Woke up" : "Sleep"}</button>
      <button className="logbtn" data-act="baby-log" data-kind="diaper"><span className="ic" style={{ background: "var(--m-sand-bg)", color: "var(--sand)" }}><Ico n="drop" s={22} /></span>Diaper</button>
    </div>
    {nx2 ? <button className="row" data-act="event" data-id={nx2.e.id} data-day={nx2.day} style={{ marginTop: 14, padding: "12px 16px", borderRadius: 16, background: "var(--sage-soft)", width: "100%", textAlign: "left" }}><span className="hand grow" style={{ fontSize: 20, color: "var(--deep)" }}>Next up: {nx2.e.title}, {nx2.day === todayKey() ? "today" : DOW_LONG[dowIdx(fromYmd(nx2.day))]} at {fmtT(nx2.e.start)}</span></button> : null}
    <div className="col" style={{ marginTop: 18 }}><span className="eyebrow" style={{ marginBottom: 8 }}>Today's log</span><div className="paper" style={{ padding: "4px 16px" }}>{log.length ? log : <Empty14>Nothing logged yet. Tap Feed, Sleep or Diaper as it happens.</Empty14>}</div></div>
  </>;
}

/* ---------- health ---------- */
export const RKIND = { checkup: ["heart", "blue", "Checkup"], vaccine: ["shield", "sage", "Vaccine"], dentist: ["smile", "sand", "Dentist"], allergy: ["bell", "rose", "Allergy"], other: ["note", "olive", "Note"] };
export function Health() {
  const who = pickWho(sorted(S.members), (S.members.find(m => m.style === "kid") || {}).id || meId()), k = todayKey(), now = nowMin();
  const meds = S.meds.filter(m => m.member === who && medActive(m, k));
  const done = S.meds.filter(m => m.member === who && !medActive(m, k));
  const recs = S.health.filter(r => r.member === who);
  const allergies = recs.filter(r => r.kind === "allergy");
  const upcoming = recs.filter(r => r.next && r.next >= k).sort((a, b) => a.next.localeCompare(b.next));
  const hist = recs.filter(r => r.kind !== "allergy").sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const medCard = m => <div key={m.id} className="paper" style={{ padding: "14px 16px" }}>
    <div className="between"><button data-act="ent-edit" data-kind="med" data-id={m.id} className="col" style={{ textAlign: "left", minWidth: 0 }}><b style={{ fontWeight: 600, fontSize: 16 }}>{m.name}</b><span className="small">{[m.dose, m.until ? "until " + fmtDay(m.until) : "", m.note].filter(Boolean).join(" · ")}</span></button><span className="lic" style={{ background: "var(--m-blue-bg)", color: "var(--blue)" }}><Ico n="pill" s={18} /></span></div>
    <div className="chips" style={{ marginTop: 10 }}>{(m.times || []).map(t => { const g = m.log && m.log[k] && m.log[k][t]; const tm = fromHHMM(t);
      return g ? <button key={t} className="chip on plain" data-act="med-give" data-id={m.id} data-t={t} aria-pressed="true"><Tick /> {fmtT(tm)} · {memName(g.by)}</button>
        : <button key={t} className={"chip plain " + (tm < now ? "late" : "")} data-act="med-give" data-id={m.id} data-t={t} aria-pressed="false">{fmtT(tm)} · Give</button>; })}</div></div>;
  const recRow = r => { const kd = RKIND[r.kind] || RKIND.other; const n = r.next ? dayDiff(k, r.next) : null;
    return <button key={r.id} className="lrow" data-act="ent-edit" data-kind="record" data-id={r.id}><span className="lic" style={{ background: `var(--m-${kd[1]}-bg)`, color: `var(--m-${kd[1]})` }}><Ico n={kd[0]} s={18} /></span><span className="col grow"><span style={{ fontWeight: 500 }}>{r.title}</span><span className="small">{[kd[2], r.date ? fmtDay(r.date) : "", r.note].filter(Boolean).join(" · ")}</span></span>{n != null && n >= 0 ? <span className={"tag " + (n <= 14 ? "blue" : "muted")}>{n === 0 ? "today" : "next " + fmtDay(r.next)}</span> : null}</button>; };
  return <>
    <PageHead title="Health" actions={<AddBtn data-act="ent-new" data-kind="record" data-who={who || ""} label="Add a health record" />} />
    <PersonChips sel={who} act="who" />
    {allergies.length ? <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 14, padding: "12px 14px", borderRadius: 16, background: "var(--m-rose-bg)" }}><span style={{ color: "var(--rose-ink)" }}><Ico n="bell" s={18} /></span><b style={{ fontWeight: 600, color: "var(--rose-ink)" }}>Allergies:</b>{allergies.map(a => <button key={a.id} className="tag warn" style={{ background: "var(--surface)" }} data-act="ent-edit" data-kind="record" data-id={a.id}>{a.title}</button>)}</div> : null}
    <SecHead label="Medicine today" attrs={{ "data-act": "ent-new", "data-kind": "med", "data-who": who || "" }} action="Add medicine" />
    <div className={gridIf(meds.length)} style={{ gap: 10 }}>{meds.length ? meds.map(medCard) : <div className="empty">No medicine scheduled for {memName(who)}. Add one to get reminders and a “given by” log.</div>}</div>
    {upcoming.length ? <><SecHead label="Coming up" /><div className="paper" style={{ padding: "4px 16px" }}>{upcoming.map(recRow)}</div></> : null}
    <SecHead label="History" />
    <div className="paper" style={{ padding: "4px 16px" }}>{hist.length ? hist.map(recRow) : <Empty14>Checkups, vaccines and dentist visits will show here.</Empty14>}</div>
    {done.length ? <p className="small" style={{ marginTop: 14 }}>Finished medicine: {done.map((m, i) => <span key={m.id}>{i ? ", " : ""}<button data-act="ent-edit" data-kind="med" data-id={m.id} style={{ textDecoration: "underline" }}>{m.name}</button></span>)}</p> : null}
  </>;
}

/* ---------- school ---------- */
export function School() {
  const pool = S.members.some(m => m.style === "kid") ? sorted(S.members).filter(m => m.style === "kid") : sorted(S.members);
  const who = pickWho(pool), k = todayKey();
  const slips = S.school.filter(x => x.kind === "slip" && (x.member === who || x.member === "all")).sort((a, b) => (a.done - b.done) || String(a.due || "9").localeCompare(String(b.due || "9")));
  const wk = ymd(monday(new Date())), lunch = S.school.find(x => x.id === "lunch-" + wk), days = (lunch && lunch.days) || {};
  const cons = S.contacts.filter(c => c.role === "school" && (!c.member || c.member === "all" || c.member === who));
  const tIdx = dowIdx(new Date());
  return <>
    <PageHead title="School" />
    <PersonChips sel={who} act="who" list={pool} />
    <SecHead label="Forms and slips" attrs={{ "data-act": "ent-new", "data-kind": "slip", "data-who": who || "" }} action="Add a form" />
    <div className="paper" style={{ padding: "4px 16px" }}>{slips.length ? slips.map(x => { const n = x.due ? dayDiff(k, x.due) : null;
      return <div key={x.id} className="lrow"><button data-act="slip-toggle" data-id={x.id} aria-pressed={!!x.done} aria-label="Signed and returned"><span className={"box " + (x.done ? "on" : "")}>{x.done ? <Tick /> : null}</span></button><button className="col grow" data-act="ent-edit" data-kind="slip" data-id={x.id} style={{ textAlign: "left", minWidth: 0 }}><span style={{ fontWeight: 500 }}><StrikeIf on={x.done} t={x.title} /></span><span className="small">{x.done ? "Signed and returned" : x.due ? "Due " + fmtDayW(x.due) : "No due date"}</span></button>{!x.done && n != null ? <span className={"tag " + (n <= 2 ? "warn" : "muted")}>{n < 0 ? "late" : rel(n)}</span> : null}</div>; }) : <Empty14>No forms waiting. Add permission slips and order forms here so nobody forgets to sign.</Empty14>}</div>
    <div className="sechead"><span className="eyebrow">Lunch this week</span><button data-act="lunch-edit">Edit</button></div>
    <div className="paper" style={{ padding: "6px 16px" }}>{[0, 1, 2, 3, 4].map(i => <div key={i} className="lrow" style={{ minHeight: 40, ...(i === tIdx ? { fontWeight: 600 } : {}) }}><span className="eyebrow" style={{ width: 40, ...(i === tIdx ? { color: "var(--sage-ink)" } : {}) }}>{DOW[i]}</span><span className="grow">{days[i] || "—"}</span></div>)}</div>
    <SecHead label="Teachers and school contacts" attrs={{ "data-act": "ent-new", "data-kind": "contact", "data-role": "school", "data-who": who || "" }} action="Add" />
    <div className="paper" style={{ padding: "4px 16px" }}>{cons.length ? cons.map(c => <ContactRow key={c.id} c={c} />) : <Empty14>Add the teacher, the front office and the bus line.</Empty14>}</div>
  </>;
}

/* ---------- sitter ---------- */
export function sitterData() {
  const k = todayKey(), info = S.sitter || {};
  const ks = kids().map(m => ({
    m,
    allergies: S.health.filter(r => r.member === m.id && r.kind === "allergy"),
    meds: S.meds.filter(x => x.member === m.id && medActive(x, k)),
    bed: S.routines.filter(r => r.member === m.id && /bed|night|sleep/i.test(r.name || "")).sort((a, b) => fromHHMM(a.time) - fromHHMM(b.time))
  }));
  const em = S.contacts.filter(c => ["emergency", "doctor"].includes(c.role)).sort((a, b) => (a.role === "emergency" ? 0 : 1) - (b.role === "emergency" ? 0 : 1));
  return { info, ks, em };
}
export function careText() {
  const { info, ks, em } = sitterData();
  const L = [`HeyTribe care sheet: ${S.tribe?.name || "our family"}`, ""];
  ks.forEach(({ m, allergies, meds, bed }) => {
    L.push(m.name.toUpperCase());
    if (allergies.length) L.push("Allergies: " + allergies.map(a => a.title + (a.note ? " (" + a.note + ")" : "")).join("; "));
    meds.forEach(x => L.push(`Medicine: ${x.name}${x.dose ? " " + x.dose : ""} at ${(x.times || []).map(t => fmtT(fromHHMM(t))).join(", ")}`));
    bed.forEach(r => L.push(`${r.name}${r.time ? " at " + fmtT(fromHHMM(r.time)) : ""}: ${(r.steps || []).map(s => s.text).join(", ")}`));
    L.push("");
  });
  if (em.length) { L.push("CONTACTS"); em.forEach(c => L.push(`${c.name}${c.phone ? ": " + c.phone : ""}${c.note ? " (" + c.note + ")" : ""}`)); L.push(""); }
  if (info.address) L.push("Address: " + info.address);
  if (info.wifi) L.push("Wi-Fi: " + info.wifi);
  if (info.rules) L.push("House rules: " + info.rules);
  if (info.notes) L.push("Notes: " + info.notes);
  return L.join("\n").trim();
}
export function Sitter() {
  const { info, ks, em } = sitterData();
  const kidCard = ({ m, allergies, meds, bed }) => <div key={m.id} className="paper" style={{ padding: "16px 18px" }}>
    <div className="row"><Face m={m} size={44} /><span className="serif" style={{ fontSize: 24 }}>{m.name}</span></div>
    {allergies.length ? <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 12, padding: "10px 12px", borderRadius: 14, background: "var(--m-rose-bg)" }}><b style={{ fontWeight: 600, color: "var(--rose-ink)" }}>Allergic to</b>{allergies.map(a => <span key={a.id} className="tag warn" style={{ background: "var(--surface)" }}>{a.title}</span>)}{allergies.filter(a => a.note).map(a => <span key={"n" + a.id} className="small" style={{ width: "100%", color: "var(--rose-ink)" }}>{a.note}</span>)}</div> : null}
    {meds.map(x => <div key={x.id} className="lrow"><span className="lic" style={{ background: "var(--m-blue-bg)", color: "var(--blue)" }}><Ico n="pill" s={18} /></span><span className="col grow"><b style={{ fontWeight: 500 }}>{x.name}{x.dose ? " · " + x.dose : ""}</b><span className="small">{(x.times || []).map(t => fmtT(fromHHMM(t))).join(", ")}{x.note ? " · " + x.note : ""}</span></span></div>)}
    {bed.map(r => <div key={r.id} className="lrow" style={{ alignItems: "flex-start" }}><span className="lic" style={{ background: "var(--m-olive-bg)", color: "var(--olive)" }}><Ico n="moon" s={18} /></span><span className="col grow"><b style={{ fontWeight: 500 }}>{r.name}{r.time ? " at " + fmtT(fromHHMM(r.time)) : ""}</b><span className="small">{(r.steps || []).map(s => s.text).join(" → ")}</span></span></div>)}
    {!allergies.length && !meds.length && !bed.length ? <p className="small" style={{ margin: "10px 0 0" }}>No allergies, medicine or bedtime routine added yet.</p> : null}
  </div>;
  const infoRows = [["Address", info.address], ["Wi-Fi", info.wifi], ["Rules", info.rules], ["Notes", info.notes]].filter(x => x[1]);
  return <>
    <PageHead title="Sitter sheet" actions={<button className="iconbtn" data-act="sitter-edit" aria-label="Edit house info"><Ico n="gear" s={18} /></button>} sub="Everything a sitter or grandparent needs, built from your tribe." />
    <div className="row" style={{ gap: 10, marginTop: 16, flexWrap: "wrap" }}><button className="btn dark grow" data-act="copy-care"><Ico n="copy" s={18} /> Copy care sheet</button>{G.TRIBE !== "SAMPLE" && G.SESSION ? <button className="btn primary grow" data-act="sitter-link"><Ico n="link" s={18} /> Share a sitter link</button> : null}</div>
    <div className={gridIf(ks.length)} style={{ gap: 12, marginTop: 16 }}>{ks.length ? ks.map(kidCard) : <div className="empty">Add kids to your tribe to build their care sheet.</div>}</div>
    <SecHead label="Emergency and doctors" attrs={{ "data-act": "ent-new", "data-kind": "contact", "data-role": "emergency" }} action="Add" />
    <div className="paper" style={{ padding: "4px 16px" }}>{em.length ? em.map(c => <ContactRow key={c.id} c={c} />) : <Empty14>Add who to call: parents, grandparents, the pediatrician and poison control.</Empty14>}</div>
    <div className="sechead"><span className="eyebrow">House info</span><button data-act="sitter-edit">Edit</button></div>
    <div className="paper" style={{ padding: "4px 16px" }}>{infoRows.length ? infoRows.map(([l, v]) => <div key={l} className="lrow" style={{ alignItems: "flex-start" }}><span className="eyebrow" style={{ width: 74, paddingTop: 3 }}>{l}</span><span className="grow" style={{ whiteSpace: "pre-line" }}>{v}</span></div>) : <Empty14>Add the address, Wi-Fi, house rules and anything else a sitter should know.</Empty14>}</div>
  </>;
}

/* ---------- home and bills ---------- */
export function Home() {
  const k = todayKey();
  const bills = S.home.filter(x => x.kind === "bill").map(b => ({ b, s: billState(b) })).sort((a, c) => (a.s.paid - c.s.paid) || (a.s.days - c.s.days));
  const ups = S.home.filter(x => x.kind === "upkeep").map(u => ({ u, n: upkeepNext(u) })).sort((a, c) => a.n.days - c.n.days);
  const subs = S.home.filter(x => x.kind === "sub").map(s => ({ s, n: subNext(s) })).sort((a, c) => (a.n ? a.n.days : 999) - (c.n ? c.n.days : 999));
  const monthly = bills.reduce((t, x) => t + (Number(x.b.amount) || 0), 0) + subs.reduce((t, x) => t + (x.s.cycle === "yearly" ? (Number(x.s.amount) || 0) / 12 : (Number(x.s.amount) || 0)), 0);
  const left = bills.filter(x => !x.s.paid && !x.b.autopay).reduce((t, x) => t + (Number(x.b.amount) || 0), 0);
  const billRow = ({ b, s }) => <div key={b.id} className="lrow"><button className="col grow" data-act="ent-edit" data-kind="bill" data-id={b.id} style={{ textAlign: "left", minWidth: 0 }}><span style={{ fontWeight: 500 }}>{b.name} {b.amount ? <span className="tabular" style={{ color: "var(--muted)", fontWeight: 400 }}>{money(b.amount)}</span> : null}</span><span className="small">{b.autopay ? "Autopay · " : ""}{s.paid ? "Paid for " + MONTHS[fromYmd(k).getMonth()] + " · next " + fmtDay(s.date) : s.days < 0 ? "Overdue since " + fmtDay(s.date) : "Due " + fmtDayW(s.date)}</span></button>{b.autopay && !s.paid ? <span className="tag muted">auto</span> : <button className={`chip plain ${s.paid ? "on" : ""} ${!s.paid && s.days < 0 ? "late" : ""}`} data-act="bill-paid" data-id={b.id} aria-pressed={s.paid}>{s.paid ? <><Tick /> Paid</> : "Mark paid"}</button>}</div>;
  const upRow = ({ u, n }) => <div key={u.id} className="lrow"><button className="col grow" data-act="ent-edit" data-kind="upkeep" data-id={u.id} style={{ textAlign: "left", minWidth: 0 }}><span style={{ fontWeight: 500 }}>{u.name}</span><span className="small">Every {Number(u.every) || 3} {Number(u.every) === 1 ? "month" : "months"} · {u.last ? "last done " + fmtDay(u.last) : "not done yet"}</span></button><span className={"tag " + (n.days < 0 ? "warn" : n.days <= 14 ? "sand" : "muted")}>{n.days < 0 ? "overdue" : n.days === 0 ? "due" : fmtDay(n.date)}</span><button className="chip plain" data-act="upkeep-done" data-id={u.id}>Done</button></div>;
  const subRow = ({ s, n }) => <button key={s.id} className="lrow" data-act="ent-edit" data-kind="sub" data-id={s.id}><span className="col grow"><span style={{ fontWeight: 500 }}>{s.name}</span><span className="small">{n ? "Renews " + fmtDay(n.date) : "No renewal date"}</span></span><span className="tabular" style={{ fontWeight: 500 }}>{money(s.amount)}<span className="small">/{s.cycle === "yearly" ? "yr" : "mo"}</span></span></button>;
  return <>
    <PageHead title="Home & bills" />
    <div className="paper" style={{ padding: "18px 20px", marginTop: 16, background: "var(--sage-soft)", border: 0 }}>
      <span className="eyebrow">Every month</span>
      <div className="serif tabular" style={{ fontSize: 40, lineHeight: 1.1, marginTop: 4 }}>{money(Math.round(monthly))}</div>
      <span className="small" style={{ fontSize: 14 }}>in bills and subscriptions{left ? <> · <b style={{ color: "var(--ink)" }}>{money(left)}</b> still to pay this month</> : null}</span>
    </div>
    <SecHead label="Bills" attrs={{ "data-act": "ent-new", "data-kind": "bill" }} action="Add a bill" />
    <div className="paper" style={{ padding: "4px 16px" }}>{bills.length ? bills.map(billRow) : <Empty14>Add rent, utilities, daycare and anything with a due date.</Empty14>}</div>
    <SecHead label="Home upkeep" attrs={{ "data-act": "ent-new", "data-kind": "upkeep" }} action="Add a task" />
    <div className="paper" style={{ padding: "4px 16px" }}>{ups.length ? ups.map(upRow) : <Empty14>Filters, smoke detectors, oil changes. Add them once and get reminded.</Empty14>}</div>
    <SecHead label="Subscriptions" attrs={{ "data-act": "ent-new", "data-kind": "sub" }} action="Add" />
    <div className="paper" style={{ padding: "4px 16px" }}>{subs.length ? subs.map(subRow) : <Empty14>Track streaming, apps and deliveries so renewals don't sneak up.</Empty14>}</div>
  </>;
}

/* ---------- documents ---------- */
export const DKIND = [["passport", "Passport"], ["id", "ID or license"], ["insurance", "Insurance"], ["medical", "Medical"], ["school", "School"], ["vehicle", "Vehicle"], ["warranty", "Warranty"], ["legal", "Legal"], ["other", "Other"]];
export function Docs() {
  const k = todayKey();
  const list = S.docs.slice().sort((a, b) => String(a.expires || "9999").localeCompare(String(b.expires || "9999")) || String(a.title).localeCompare(String(b.title)));
  const row = d => { const n = d.expires ? dayDiff(k, d.expires) : null; const kl = (DKIND.find(x => x[0] === d.kind) || DKIND[8])[1];
    return <button key={d.id} className="lrow" data-act="ent-edit" data-kind="doc" data-id={d.id}><span className="lic" style={{ background: "var(--m-blue-bg)", color: "var(--blue)" }}>{d.fileId && /^image\//.test(d.fileType || "") ? <img src={fileUrl(d.fileId)} alt="" style={{ width: 38, height: 38, objectFit: "cover", borderRadius: 12 }} /> : <Ico n="file" s={18} />}</span><span className="col grow"><span style={{ fontWeight: 500 }}>{d.title}{d.member && d.member !== "all" ? <> <span className="small">· {memName(d.member)}</span></> : null}</span><span className="small">{[kl, d.where ? "Kept: " + d.where : ""].filter(Boolean).join(" · ")}</span></span>{n != null ? <span className={"tag " + (n < 0 ? "warn" : n <= 90 ? "sand" : "muted")}>{n < 0 ? "expired" : "exp. " + fmtDay(d.expires)}</span> : null}</button>; };
  return <>
    <PageHead title="Documents" actions={<AddBtn data-act="ent-new" data-kind="doc" label="Add a document" />} />
    <p className="small" style={{ fontSize: 14, margin: "10px 0 0" }}>Keep track of where the important papers are and when they expire. Avoid storing full ID or account numbers here.</p>
    <div className="paper" style={{ padding: "4px 16px", marginTop: 14 }}>{list.length ? list.map(row) : <Empty14>Passports, insurance cards, birth certificates, warranties. Add them once and HeyTribe reminds you before they expire.</Empty14>}</div>
  </>;
}

/* ---------- trips ---------- */
const tripDates = t => t.start ? fmtDay(t.start) + (t.end && t.end !== t.start ? " – " + fmtDay(t.end) : "") : "";
export function Trips() {
  const k = todayKey(), list = S.trips.slice().sort((a, b) => String(a.start || "9").localeCompare(String(b.start || "9")));
  const up = list.filter(t => !t.end || t.end >= k), past = list.filter(t => t.end && t.end < k).reverse();
  const card = t => { const pk = t.packing || [], done = pk.filter(x => x.packed).length, n = t.start ? dayDiff(k, t.start) : null;
    return <button key={t.id} className="paper col" data-act="trip-open" data-id={t.id} style={{ padding: 18, gap: 8, textAlign: "left", width: "100%" }}><div className="between"><span className="serif" style={{ fontSize: 24, minWidth: 0 }}>{t.name}</span>{n != null && n > 0 ? <span className="tag">{rel(n)}</span> : n != null && t.end >= k ? <span className="tag sand">happening now</span> : null}</div><span className="small">{[t.where, tripDates(t)].filter(Boolean).join(" · ")}</span>{pk.length ? <div className="row" style={{ gap: 10 }}><span className="meter grow"><i style={{ width: done / pk.length * 100 + "%" }}></i></span><span className="small tabular">{done}/{pk.length} packed</span></div> : null}</button>; };
  return <>
    <PageHead title="Trips" actions={<AddBtn data-act="ent-new" data-kind="trip" label="Plan a trip" />} />
    <div className="col cardgrid" style={{ gap: 12, marginTop: 16 }}>{up.length ? up.map(card) : <div className="empty"><span className="hand">no trips planned</span>Plan one to get a shared packing list, a day-by-day plan and pet-care notes.</div>}</div>
    {past.length ? <><SecHead label="Past trips" /><div className="col cardgrid" style={{ gap: 10 }}>{past.map(card)}</div></> : null}
  </>;
}
export function Trip() {
  const t = S.trips.find(x => x.id === UI.trip); if (!t) { UI.view = "trips"; return Trips(); }
  const pk = t.packing || [], plan = (t.plan || []).slice().sort((a, b) => String(a.day).localeCompare(String(b.day))), done = pk.filter(x => x.packed).length;
  const sub = [t.where, tripDates(t)].filter(Boolean).join(" · ");
  const field = { border: "1.5px solid var(--line)", borderRadius: 12, background: "var(--surface)" };
  return <>
    <PageHead title={t.name} actions={<button className="iconbtn" data-act="ent-edit" data-kind="trip" data-id={t.id} aria-label="Edit trip"><Ico n="gear" s={18} /></button>} back="trips" sub={sub} />
    <div className="sechead"><span className="eyebrow">Packing · {done} of {pk.length}</span>{pk.length ? null : <button data-act="pack-basics">+ Add the basics</button>}</div>
    <div className="paper" style={{ padding: "4px 16px 6px" }}>
      <form data-form="pack" className="inline-add"><input id="pack-new" name="text" maxLength={60} placeholder="Add something to pack" aria-label="Add something to pack" /><button aria-label="Add" style={{ color: "var(--sage-ink)" }}><Ico n="plus" s={22} sw={2.2} /></button></form>
      {pk.length ? <span className="meter" style={{ margin: "2px 0 6px" }}><i style={{ width: done / pk.length * 100 + "%" }}></i></span> : null}
      {pk.slice().sort((a, b) => a.packed - b.packed).map(x => <div key={x.id} className="lrow"><button className="row grow" data-act="pack-toggle" data-id={x.id} aria-pressed={!!x.packed} style={{ textAlign: "left" }}><span className={"box " + (x.packed ? "on" : "")}>{x.packed ? <Tick /> : null}</span><span className="grow"><StrikeIf on={x.packed} t={x.text} /></span></button><button className="iconbtn" style={{ width: 32, height: 32, border: 0, color: "var(--faint)" }} data-act="pack-del" data-id={x.id} aria-label={"Remove " + x.text}><Ico n="x" s={15} sw={2} /></button></div>)}
    </div>
    <SecHead label="Plan" />
    <div className="paper" style={{ padding: "4px 16px 10px" }}>
      {plan.map(p => <div key={p.id} className="lrow"><span className="tag" style={{ minWidth: 86, justifyContent: "center" }}>{p.day ? fmtDayW(p.day) : "Anytime"}</span><span className="grow">{p.text}</span><button className="iconbtn" style={{ width: 32, height: 32, border: 0, color: "var(--faint)" }} data-act="plan-del" data-id={p.id} aria-label="Remove"><Ico n="x" s={15} sw={2} /></button></div>)}
      <form data-form="plan" className="row" style={{ gap: 8, paddingTop: 10, flexWrap: "wrap" }}><input id="plan-day" name="day" type="date" defaultValue={t.start || todayKey()} aria-label="Day" style={{ ...field, padding: "8px 10px" }} /><input id="plan-text" name="text" maxLength={80} placeholder="Leave after school" aria-label="What's happening" style={{ ...field, flex: "1 1 150px", minWidth: 0, padding: "9px 12px" }} /><button className="btn primary" style={{ minHeight: 40, padding: "0 16px" }}>Add</button></form>
    </div>
    <div className="sechead"><span className="eyebrow">Pet and plant care</span><button data-act="ent-edit" data-kind="trip" data-id={t.id}>Edit</button></div>
    <div className="paper" style={{ padding: "14px 16px" }}>{t.petcare ? <p style={{ margin: 0, whiteSpace: "pre-line" }}>{t.petcare}</p> : <span className="small">Who's feeding the pets and watering the plants while you're away?</span>}</div>
  </>;
}

/* ---------- contacts ---------- */
export const ROLES = [["emergency", "Emergency"], ["doctor", "Doctors and dentists"], ["school", "School"], ["family", "Family and friends"], ["sitter", "Sitters"], ["other", "Other"]];
export function ContactRow({ c }) {
  return <div className="lrow"><button className="col grow" data-act="ent-edit" data-kind="contact" data-id={c.id} style={{ textAlign: "left", minWidth: 0 }}><b style={{ fontWeight: 600 }}>{c.name}</b><span className="small">{[c.member && c.member !== "all" ? memName(c.member) : "", c.note].filter(Boolean).join(" · ")}</span></button>{c.phone ? <><span className="sel tabular" style={{ fontSize: 14, whiteSpace: "nowrap" }}>{c.phone}</span><button className="iconbtn" style={{ width: 34, height: 34 }} data-act="copy" data-text={c.phone} aria-label={`Copy ${c.name}'s number`}><Ico n="copy" s={15} /></button></> : null}</div>;
}
export function Contacts() {
  const groups = ROLES.map(([r, l]) => [l, S.contacts.filter(c => (c.role || "other") === r).sort((a, b) => String(a.name).localeCompare(String(b.name)))]).filter(g => g[1].length);
  return <>
    <PageHead title="Contacts" actions={<AddBtn data-act="ent-new" data-kind="contact" label="Add a contact" />} />
    {groups.length ? groups.map(([l, arr]) => <><SecHead key={"h" + l} label={l} /><div key={"p" + l} className="paper" style={{ padding: "4px 16px" }}>{arr.map(c => <ContactRow key={c.id} c={c} />)}</div></>) : <div className="empty" style={{ marginTop: 16 }}><span className="hand">nobody saved yet</span>Add the pediatrician, the school office, grandparents and your go-to sitter. Emergency contacts show up on the sitter sheet.</div>}
  </>;
}
