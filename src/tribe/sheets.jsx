// Sheets for plans, chores, people, the hub, kid view, lunch, house info, and the generic editors.
import { useState } from "react";
import { S, G, UI, openSheet, closeSheet, mem, meId, memName, sorted, todayKey, fmtT, fmtDay, toHHMM, fromHHMM, fromYmd, ymd,
  monday, dowIdx, DOW, DOW_LONG, MONTHS, dl, okColor, COLORS, SKINS, HAIRS, uid, parseClock, go, fileUrl } from "./core.js";
import { Ico, Face, WhoFace, MemberOptions } from "./ui.jsx";
import { REPEATS, repLabel, conflictFor } from "./logic.js";
import { DKIND, ROLES, RKIND } from "./views/Home.jsx";

/* ---------- plans ---------- */
export function eventSheet(id, day) {
  const e = S.events.find(x => x.id === id); if (!e) return;
  day = day || e.date;
  openSheet(() => <EventTicket id={id} day={day} />);
}
function EventTicket({ id, day }) {
  const e = S.events.find(x => x.id === id); if (!e) return null;
  const c = e.member === "all" ? "sage" : okColor(mem(e.member)?.color), cf = conflictFor(e, day), d = fromYmd(day);
  const lbl = { fontSize: 12, opacity: .8 };
  return <>
    <div className="ticket">
      <div className="top" style={{ background: `var(--m-${c})` }}>
        <div className="between"><span className="eyebrow" style={{ color: "rgba(255,255,255,.8)" }}>{DOW_LONG[dowIdx(d)]}, {MONTHS[d.getMonth()].slice(0, 3)} {d.getDate()}{e.repeat ? " · " + repLabel(e.repeat) : ""}{e.endDate ? " – " + fmtDay(e.endDate) : ""}</span><WhoFace id={e.member} size={40} /></div>
        <div className="serif" style={{ fontSize: 32, lineHeight: 1.05, marginTop: 10, letterSpacing: "-.5px", overflowWrap: "anywhere" }}>{e.title}</div>
        <div className="row" style={{ gap: 26, marginTop: 18, flexWrap: "wrap" }}>
          {e.allDay ? <div className="col"><span style={lbl}>When</span><span className="serif" style={{ fontSize: 24 }}>{e.endDate ? "Through " + fmtDay(e.endDate) : "All day"}</span></div> : <><div className="col"><span style={lbl}>Starts</span><span className="serif tabular" style={{ fontSize: 24 }}>{fmtT(e.start)}</span></div>
            <div className="col"><span style={lbl}>Ends</span><span className="serif tabular" style={{ fontSize: 24 }}>{fmtT(e.end)}</span></div></>}
          <div className="col"><span style={lbl}>Who</span><span className="serif" style={{ fontSize: 24 }}>{memName(e.member)}</span></div>
        </div>
      </div>
      <div className="perf"></div>
      <div className="col" style={{ padding: "18px 20px 20px", gap: 14 }}>
        {e.place ? <div className="row"><Ico n="pin" s={20} /><span>{e.place}</span></div> : null}
        <label className="field"><span className="row" style={{ gap: 8 }}><Ico n="car" s={18} /><span className="small">Who's driving</span></span>
          <select id="ev-driver" data-act-change="driver" data-id={e.id} data-day={day} defaultValue={e.driver || ""}><option value="">Nobody needed</option><MemberOptions /></select></label>
        {cf ? <p className="hand" style={{ fontSize: 15, color: "var(--rose-ink)", margin: 0 }}>Heads up: {memName(e.driver)} has {cf.title} at {fmtT(cf.start)}.</p> : null}
        {e.note ? <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.5 }}>{e.note}</p> : null}
      </div>
    </div>
    <div className="row" style={{ gap: 10, marginTop: 16, flexWrap: "wrap" }}><button className="btn danger" data-act="event-del" data-id={e.id}><Ico n="trash" s={18} /> {e.repeat ? "Delete series" : "Delete"}</button>{e.repeat ? <button className="btn ghost" data-act="event-skip" data-id={e.id} data-day={day}>Skip this day</button> : null}<button className="btn ghost" data-act="event-edit" data-id={e.id}><Ico n="edit" s={18} /> Edit</button><button className="btn dark grow" data-act="close">Done</button></div>
  </>;
}
function EventForm({ e, v }) {
  const [allDay, setAllDay] = useState(!!v.allDay), [rep, setRep] = useState(v.repeat || "");
  return <form data-form="event" data-id={e ? e.id : ""} className="col" style={{ gap: 14 }}>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>{e ? "Edit plan" : "New plan"}</h2>
    <div className="field"><label htmlFor="ev-title">What</label><input id="ev-title" name="title" required maxLength={60} placeholder="Soccer practice" defaultValue={v.title || ""} autoFocus={!e} /></div>
    <div className="grid2"><div className="field"><label htmlFor="ev-who">Who</label><select id="ev-who" name="member" defaultValue={v.member}><MemberOptions extra={<option value="all">Everyone</option>} /></select></div>
      <div className="field"><label htmlFor="ev-date">Day</label><input id="ev-date" name="date" type="date" defaultValue={v.date} required /></div></div>
    <label className="row" style={{ gap: 10, fontSize: 15 }}><input type="checkbox" name="allDay" id="ev-allday" defaultChecked={!!v.allDay} onChange={x => setAllDay(x.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--sage)" }} /> All day or several days</label>
    <div className="grid2" id="ev-times" hidden={allDay}><div className="field"><label htmlFor="ev-start">Starts</label><input id="ev-start" name="start" type="time" defaultValue={toHHMM(v.start || 960)} /></div>
      <div className="field"><label htmlFor="ev-end">Ends</label><input id="ev-end" name="end" type="time" defaultValue={toHHMM(v.end || 1020)} /></div></div>
    <div className="field" id="ev-enddate" hidden={!allDay}><label htmlFor="ev-ed">Last day (optional)</label><input id="ev-ed" name="endDate" type="date" defaultValue={v.endDate || ""} /></div>
    <div className="grid2"><div className="field"><label htmlFor="ev-drv">Driving</label><select id="ev-drv" name="driver" defaultValue={v.driver || ""}><option value="">Nobody</option><MemberOptions /></select></div>
      <div className="field"><label htmlFor="ev-rep">Repeats</label><select id="ev-rep" name="repeat" defaultValue={v.repeat || ""} onChange={x => setRep(x.target.value)}>{REPEATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div></div>
    <div className="field" id="ev-untilf" hidden={!rep}><label htmlFor="ev-until">Stop repeating after (optional)</label><input id="ev-until" name="until" type="date" defaultValue={v.until || ""} /></div>
    <div className="field"><label htmlFor="ev-place">Where</label><input id="ev-place" name="place" maxLength={60} placeholder="Optional" defaultValue={v.place || ""} /></div>
    <div className="field"><label htmlFor="ev-note">Notes</label><input id="ev-note" name="note" maxLength={140} placeholder="Bring the insurance card" defaultValue={v.note || ""} /></div>
    <button className="btn primary">{e ? "Save changes" : "Add to calendar"}</button></form>;
}
export function eventNewSheet(day, id) {
  const e = id ? S.events.find(x => x.id === id) : null;
  const v = e || { member: meId(), date: day || todayKey(), start: 960, end: 1020, repeat: "" };
  openSheet(() => <EventForm key={id || "new"} e={e} v={v} />);
}

/* ---------- chores ---------- */
function ChoreForm({ c }) {
  const [days, setDays] = useState(c?.days || [0, 1, 2, 3, 4, 5, 6]);
  return <form data-form="chore" data-id={c?.id || ""} className="col" style={{ gap: 14 }}>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>{c ? "Edit chore" : "New chore"}</h2>
    <div className="field"><label htmlFor="ch-title">Chore</label><input id="ch-title" name="title" required maxLength={40} defaultValue={c?.title || ""} placeholder="Feed the dog" autoFocus /></div>
    <div className="field"><label htmlFor="ch-who">Whose job</label><select id="ch-who" name="member" defaultValue={c?.member || UI.choreMember}><MemberOptions /></select></div>
    <div className="field"><label>Which days</label><div className="daypick">{DOW.map((d, i) => <button key={i} type="button" className={days.includes(i) ? "on" : ""} data-day-toggle={i} aria-pressed={days.includes(i)} data-no-tr="" onClick={() => setDays(days.includes(i) ? days.filter(x => x !== i) : [...days, i])}>{dl(i)}</button>)}</div></div>
    <div className="row" style={{ gap: 10 }}>{c ? <button type="button" className="btn danger" data-act="chore-del" data-id={c.id}><Ico n="trash" s={18} /> Delete</button> : null}<button className="btn primary grow">{c ? "Save" : "Add chore"}</button></div></form>;
}
export function choreSheet(id) { const c = id ? S.chores.find(x => x.id === id) : null; openSheet(() => <ChoreForm key={id || "new"} c={c} />); }

/* ---------- people ---------- */
function MemberForm({ m }) {
  const [look, setLook] = useState({ style: m?.style || "short", color: m?.color || COLORS[S.members.length % COLORS.length], skin: m?.skin || SKINS[(S.members.length + 1) % SKINS.length], hair: m?.hair || HAIRS[(S.members.length + 1) % HAIRS.length] });
  const pick = (k, v) => setLook({ ...look, [k]: v });
  const { style, color, skin, hair } = look;
  // the hidden field named "style" hides form.style, so React can't set the gap; it goes on as a plain attribute below
  return <form data-form="member" data-id={m?.id || ""} className="col" ref={el => { if (el) el.setAttribute("style", "gap:14px"); }}>
    <div className="row"><span id="mem-preview"><Face m={{ name: "", style, color, skin, hair }} size={56} /></span><h2 className="serif" style={{ fontSize: 28, margin: 0 }}>{m ? "Edit " + m.name : "Add to the tribe"}</h2></div>
    <div className="field"><label htmlFor="mem-name">Name</label><input id="mem-name" name="name" required maxLength={20} defaultValue={m?.name || ""} autoFocus /></div>
    <div className="field"><label>Look</label><div className="chips">{[["short", "Short hair"], ["long", "Long hair"], ["kid", "Kid"], ["baby", "Baby"]].map(([v, l]) => <button key={v} type="button" className={"chip plain " + (v === style ? "on" : "")} data-pick="style" data-v={v} onClick={() => pick("style", v)}>{l}</button>)}</div></div>
    <div className="field"><label>Color</label><div className="swatches">{COLORS.map(c => <button key={c} type="button" className={"sw " + (c === color ? "on" : "")} data-pick="color" data-v={c} style={{ background: `var(--m-${c})` }} aria-label={c} onClick={() => pick("color", c)}></button>)}</div></div>
    <div className="field"><label>Skin</label><div className="swatches">{SKINS.map(c => <button key={c} type="button" className={"sw " + (c === skin ? "on" : "")} data-pick="skin" data-v={c} style={{ background: c }} aria-label="Skin tone" onClick={() => pick("skin", c)}></button>)}</div></div>
    <div className="field"><label>Hair</label><div className="swatches">{HAIRS.map(c => <button key={c} type="button" className={"sw " + (c === hair ? "on" : "")} data-pick="hair" data-v={c} style={{ background: c }} aria-label="Hair color" onClick={() => pick("hair", c)}></button>)}</div></div>
    <input type="hidden" name="style" value={style} /><input type="hidden" name="color" value={color} /><input type="hidden" name="skin" value={skin} /><input type="hidden" name="hair" value={hair} />
    <div className="row" style={{ gap: 10 }}>{m ? <button type="button" className="btn danger" data-act="member-del" data-id={m.id}><Ico n="trash" s={18} /> Remove</button> : null}<button className="btn primary grow">{m ? "Save" : "Add"}</button></div></form>;
}
export function memberSheet(id) { const m = id ? mem(id) : null; openSheet(() => <MemberForm key={id || "new"} m={m} />); }
export function whoSheet() {
  openSheet(() => <div className="col" style={{ gap: 10 }}><h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Which one is you?</h2><span className="small" style={{ fontSize: 14 }}>So the things you add show your face. You can change it later in Family &amp; settings.</span>
    {sorted(S.members).filter(m => m.style !== "baby").map(m => <button key={m.id} className="choice" data-act="setme" data-id={m.id} data-close="1"><Face m={m} size={44} /><b className="grow" style={{ fontWeight: 600 }}>{m.name}</b><Ico n="fwd" s={18} sw={2} /></button>)}
    <button className="btn ghost" data-act="member-new">I'm not listed yet</button></div>);
}

/* ---------- everything hub, kid view, lunch, house info ---------- */
const HUB = [
  ["chores", "check", "rose", "Chores"], ["routines", "sun", "sand", "Routines"], ["menu", "pot", "sand", "Dinner menu"],
  ["health", "heart", "blue", "Health"], ["baby", "bottle", "olive", "Baby log"], ["school", "book", "sage", "School"],
  ["sitter", "shield", "rose", "Sitter sheet"], ["home", "dollar", "olive", "Home & bills"], ["docs", "file", "blue", "Documents"],
  ["trips", "plane", "sage", "Trips"], ["contacts", "phone", "sand", "Contacts"], ["fridge", "note", "rose", "Fridge"],
  ["kid", "smile", "blue", "Kid view"], ["calendar", "cal", "sage", "Calendar"], ["family", "gear", "olive", "Family & settings"]
];
export function moreSheet() {
  openSheet(() => <><h2 className="serif" style={{ fontSize: 28, margin: "0 0 14px" }}>Everything</h2><div className="hub">{HUB.map(([v, ic, tone, l]) => <button key={v} className="hubtile" {...(v === "kid" ? { "data-act": "kid-pick" } : { "data-go": v })}><span className="ic" style={{ background: `var(--m-${tone}-bg)`, color: `var(--m-${tone})` }}><Ico n={ic} s={22} /></span>{l}</button>)}</div></>);
}
export function kidPick() {
  const ks = sorted(S.members).filter(m => m.style === "kid");
  if (ks.length === 1) { closeSheet(); UI.kid = ks[0].id; go("kid"); return; }
  openSheet(() => <div className="col" style={{ gap: 10 }}><h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Whose view?</h2>{ks.length ? ks.map(k => <button key={k.id} className="choice" data-act="kid-go" data-id={k.id}><Face m={k} size={44} /><b className="grow" style={{ fontWeight: 600 }}>{k.name}</b><Ico n="fwd" s={18} sw={2} /></button>) : <div className="empty">Add a family member with the kid look first.</div>}</div>);
}
export function lunchSheet() {
  const wk = ymd(monday(new Date())), l = S.school.find(x => x.id === "lunch-" + wk), days = (l && l.days) || {};
  openSheet(() => <form data-form="lunch" data-week={wk} className="col" style={{ gap: 12 }}><h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Lunch this week</h2>{[0, 1, 2, 3, 4].map(i => <div key={i} className="field"><label htmlFor={"ln-" + i}>{DOW_LONG[i]}</label><input id={"ln-" + i} name={"d" + i} maxLength={50} defaultValue={days[i] || ""} placeholder={["Pizza", "Chicken tacos", "Mac and cheese", "Turkey sandwich", "Pancakes"][i]} /></div>)}<button className="btn primary">Save</button></form>);
}
export function sitterInfoSheet() {
  const i = S.sitter || {};
  openSheet(() => <form data-form="sitter-info" className="col" style={{ gap: 12 }}><h2 className="serif" style={{ fontSize: 28, margin: 0 }}>House info</h2>
    <div className="field"><label htmlFor="si-a">Address</label><input id="si-a" name="address" maxLength={120} defaultValue={i.address || ""} /></div>
    <div className="field"><label htmlFor="si-w">Wi-Fi</label><input id="si-w" name="wifi" maxLength={120} defaultValue={i.wifi || ""} placeholder="Network name and where the password is" /></div>
    <div className="field"><label htmlFor="si-r">House rules</label><textarea id="si-r" name="rules" rows={3} maxLength={400} defaultValue={i.rules || ""}></textarea></div>
    <div className="field"><label htmlFor="si-n">Anything else</label><textarea id="si-n" name="notes" rows={3} maxLength={400} placeholder="Pets, spare key, where the first aid kit is" defaultValue={i.notes || ""}></textarea></div>
    <button className="btn primary">Save</button></form>);
}

/* ---------- generic editors ---------- */
export const ENT = {
  bill: { col: "home", title: "Bill", fixed: { kind: "bill" }, fields: [
    { name: "name", label: "Bill", required: 1, ph: "Electric" },
    { name: "amount", label: "Amount ($)", type: "number", step: "0.01", min: 0 },
    { name: "dueDay", label: "Due day of the month", type: "number", min: 1, max: 31, required: 1, value: 1 },
    { name: "autopay", label: "Paid automatically", type: "checkbox" }] },
  upkeep: { col: "home", title: "Home task", fixed: { kind: "upkeep" }, fields: [
    { name: "name", label: "Task", required: 1, ph: "Change the furnace filter" },
    { name: "every", label: "Every how many months", type: "number", min: 1, max: 60, value: 3 },
    { name: "last", label: "Last done", type: "date" }] },
  sub: { col: "home", title: "Subscription", fixed: { kind: "sub" }, fields: [
    { name: "name", label: "Subscription", required: 1, ph: "Streaming service" },
    { name: "amount", label: "Price ($)", type: "number", step: "0.01", min: 0 },
    { name: "cycle", label: "Billed", type: "select", options: [["monthly", "Every month"], ["yearly", "Every year"]] },
    { name: "renews", label: "Next renewal", type: "date" }] },
  doc: { col: "docs", title: "Document", fields: [
    { name: "title", label: "Document", required: 1, ph: "Passport" },
    { name: "kind", label: "Type", type: "select", options: DKIND },
    { name: "member", label: "Whose", type: "select", options: "members+all" },
    { name: "expires", label: "Expires", type: "date" },
    { name: "where", label: "Where it's kept", ph: "Fireproof box, hall closet" },
    { name: "note", label: "Notes", type: "textarea" },
    { name: "file", label: "Photo or PDF", type: "file" }] },
  contact: { col: "contacts", title: "Contact", fields: [
    { name: "name", label: "Name", required: 1, ph: "Dr. Rivera" },
    { name: "role", label: "Type", type: "select", options: ROLES },
    { name: "phone", label: "Phone", type: "tel", ph: "(570) 555-0100" },
    { name: "email", label: "Email", type: "email" },
    { name: "member", label: "For", type: "select", options: "members+all" },
    { name: "note", label: "Notes", ph: "2nd grade teacher, Room 14" }] },
  record: { col: "health", title: "Health record", fields: [
    { name: "member", label: "Who", type: "select", options: "members" },
    { name: "kind", label: "Type", type: "select", options: Object.keys(RKIND).map(k => [k, RKIND[k][2]]) },
    { name: "title", label: "What", required: 1, ph: "Flu shot, 9-month checkup, peanuts" },
    { name: "date", label: "Date", type: "date" },
    { name: "next", label: "Next due", type: "date" },
    { name: "note", label: "Notes", type: "textarea" }] },
  med: { col: "meds", title: "Medicine", fields: [
    { name: "member", label: "Who", type: "select", options: "members" },
    { name: "name", label: "Medicine", required: 1, ph: "Amoxicillin" },
    { name: "dose", label: "Dose", ph: "5 ml" },
    { name: "times", label: "Times (comma separated)", required: 1, ph: "8am, 8pm", get: r => (r.times || []).map(t => fmtT(fromHHMM(t))).join(", ") },
    { name: "start", label: "Starting", type: "date" },
    { name: "until", label: "Stop after", type: "date" },
    { name: "note", label: "Notes", ph: "With food" }],
    toData(d) { const ts = String(d.times || "").split(/[,;]+/).map(parseClock).filter(Boolean); if (!ts.length) return { error: "Add at least one time, like 8am or 20:00." }; d.times = [...new Set(ts)].sort(); if (!d.start) d.start = todayKey(); return d; } },
  slip: { col: "school", title: "Form or slip", fixed: { kind: "slip" }, fields: [
    { name: "member", label: "For", type: "select", options: "members+all" },
    { name: "title", label: "Form", required: 1, ph: "Field trip permission" },
    { name: "due", label: "Due", type: "date" },
    { name: "done", label: "Signed and returned", type: "checkbox" }] },
  routine: { col: "routines", title: "Routine", fields: [
    { name: "member", label: "For", type: "select", options: "members" },
    { name: "name", label: "Routine", required: 1, ph: "Bedtime" },
    { name: "time", label: "Starts at", type: "time" },
    { name: "steps", label: "Steps, one per line", type: "textarea", required: 1, ph: "Bath\nPajamas\nBrush teeth\nTwo books", get: r => (r.steps || []).map(s => s.text).join("\n") }],
    toData(d, rec) { const old = rec.steps || []; const lines = String(d.steps || "").split("\n").map(s => s.trim()).filter(Boolean).slice(0, 20); if (!lines.length) return { error: "Add at least one step." }; d.steps = lines.map(t => { const o = old.find(s => s.text === t); return { id: o ? o.id : uid(), text: t.slice(0, 60) }; }); return d; } },
  countdown: { col: "countdowns", title: "Countdown", fields: [
    { name: "title", label: "Counting down to", required: 1, ph: "Beach trip, Leo's birthday, last day of school" },
    { name: "date", label: "Date", type: "date", required: 1 },
    { name: "member", label: "Whose big day", type: "select", options: "members+all" },
    { name: "tone", label: "Card color", type: "select", options: [["sage", "Sage"], ["blue", "Blue"], ["rose", "Rose"], ["olive", "Olive"], ["sand", "Sand"]] },
    { name: "yearly", label: "Repeats every year (birthdays, holidays)", type: "checkbox" }] },
  trip: { col: "trips", title: "Trip", fields: [
    { name: "name", label: "Trip", required: 1, ph: "Beach weekend" },
    { name: "where", label: "Where", ph: "Ocean City" },
    { name: "start", label: "Leaving", type: "date" },
    { name: "end", label: "Coming home", type: "date" },
    { name: "petcare", label: "Pet and plant care", type: "textarea", ph: "Neighbor feeds the dog at 8am and 6pm" }],
    toData(d, rec) { if (d.start && d.end && d.end < d.start) d.end = d.start; if (!rec.id) { d.packing = []; d.plan = []; } return d; } }
};
function Field({ f, rec }) {
  const id = "f-" + f.name, val = f.get ? f.get(rec) : (rec[f.name] ?? f.value ?? "");
  if (f.type === "checkbox") return <label className="row" style={{ gap: 10, fontWeight: 500 }} htmlFor={id}><input type="checkbox" id={id} name={f.name} defaultChecked={!!val} style={{ width: 22, height: 22, accentColor: "var(--sage)" }} />{f.label}</label>;
  if (f.type === "file") {
    const prev = rec.fileId ? (/^image\//.test(rec.fileType || "") ? <img className="file-prev" src={fileUrl(rec.fileId)} alt={rec.title || "Document photo"} /> : <a href={fileUrl(rec.fileId)} target="_blank" rel="noopener" style={{ color: "var(--sage-ink)", fontWeight: 600 }}>Open {rec.fileName || "file"}</a>) : null;
    return <div className="field"><label htmlFor={id}>{f.label}</label>{prev}<input type="file" id={id} name={f.name} accept="image/*,application/pdf" /></div>;
  }
  let input;
  if (f.type === "select") {
    if (f.options === "members") input = <select id={id} name={f.name} defaultValue={val || UI.who || meId()}><MemberOptions /></select>;
    else if (f.options === "members+all") input = <select id={id} name={f.name} defaultValue={val || "all"}><MemberOptions extra={<option value="all">Everyone</option>} /></select>;
    else input = <select id={id} name={f.name} defaultValue={String(val)}>{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  } else if (f.type === "textarea") input = <textarea id={id} name={f.name} rows={4} maxLength={600} placeholder={f.ph || ""} required={!!f.required} defaultValue={val}></textarea>;
  else input = <input id={id} name={f.name} type={f.type || "text"} defaultValue={val} required={!!f.required} min={f.min} max={f.max} step={f.step} maxLength={120} placeholder={f.ph || ""} />;
  return <div className="field"><label htmlFor={id}>{f.label}</label>{input}</div>;
}
function Editor({ kind, id, rec }) {
  const E = ENT[kind];
  return <form data-form="ent" data-kind={kind} data-id={id || ""} className="col" style={{ gap: 14 }} noValidate>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>{id ? "Edit" : "New"} {E.title.toLowerCase()}</h2>
    {E.fields.map(f => <Field key={f.name} f={f} rec={rec} />)}
    <p className="form-err small" id="ent-err" role="alert">{G.errs["ent-err"]}</p>
    <div className="row" style={{ gap: 10 }}>{id ? <button type="button" className="btn danger" data-act="ent-del" data-kind={kind} data-id={id}><Ico n="trash" s={18} /> Delete</button> : null}<button className="btn primary grow" disabled={!!G.busy["ent-go"]}>{G.busy["ent-go"] || (id ? "Save" : "Add")}</button></div></form>;
}
export function openEditor(kind, id, preset) {
  const E = ENT[kind]; if (!E) return;
  const rec = id ? (S[E.col].find(x => x.id === id) || {}) : Object.assign({}, preset || {});
  G.errs["ent-err"] = "";
  openSheet(() => <Editor key={kind + (id || "new")} kind={kind} id={id} rec={rec} />);
}
