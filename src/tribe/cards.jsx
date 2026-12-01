// Cards and sheets used across screens: plan and Premium, search, setup, announcements, co-parenting,
// reminders, install, sitter link, calendar link, who has access, support, countdowns and the Today layout.
import { useEffect, useMemo, useRef, useState } from "react";
import { S, G, UI, render, openSheet, closeSheet, toast, store, sorted, mem, memName, meId, isParent, ymd, monday,
  fmtDay, fmtDayW, fmtT, fromHHMM, money, COLORS, todayKey } from "./core.js";
import { Ico, Mark, Face, SecHead, Tick } from "./ui.jsx";
import { repLabel, premium, limited, trialDays, yearlyOn, planPrice, yearSave, priceSentence, FREE_ADD, otherTribes,
  countdownsUpcoming, layoutOf, HSECS, GPANELS, CUSTODY } from "./logic.js";
import { billingGo, REM, REM_TYPES, SUP, TK_CATS, tkUnread, tkState } from "./services.js";

/* ---------- plan and Premium ---------- */
export function PlanBtn({ plan, className, children }) {
  const [busy, setBusy] = useState(false);
  return <button className={className} data-plan={plan} disabled={busy} onClick={e => { e.stopPropagation(); billingGo("checkout", plan, setBusy); }}>{busy ? "Opening…" : children}</button>;
}
export function PlanButtons({ grow }) {
  const g = grow ? " grow" : "", sv = yearSave();
  const m = <PlanBtn plan="month" className={`btn ${yearlyOn() ? "ghost" : "primary"}${g}`}>Monthly · {planPrice("month")}</PlanBtn>;
  return yearlyOn() ? <><PlanBtn plan="year" className={`btn primary${g}`}>Yearly · {planPrice("year")}{sv > 0 ? <> <span className="save-tag">save {sv}%</span></> : null}</PlanBtn>{m}</> : m;
}
function PortalBtn({ label }) {
  const [busy, setBusy] = useState(false);
  return <button className="btn ghost" disabled={busy} onClick={e => { e.stopPropagation(); billingGo("portal", null, setBusy); }}>{busy ? "Opening…" : label}</button>;
}
export function upsell(why) {
  if (window.__track) window.__track("paywall_viewed"); // set by src/lib/analytics.js
  openSheet(() => <div className="col" style={{ gap: 14 }}>
    <span className="tag" style={{ alignSelf: "flex-start" }}>Premium</span>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>That's a Premium extra</h2>
    <p style={{ margin: 0, color: "var(--muted)" }}>{why}</p>
    <p style={{ margin: 0 }}>{priceSentence()}</p>
    <div className="col" style={{ gap: 10 }}>{G.BILLING ? <PlanButtons /> : <span className="small">Premium checkout opens soon.</span>}<button className="btn ghost" data-act="close" style={{ border: 0 }}>Not now</button></div></div>);
}
export function gate(ok, why) { if (ok || !limited()) return true; upsell(why); return false; }
export function gateTribes() { return !otherTribes().length || !G.TRIBE || G.TRIBE === "SAMPLE" ? true : gate(false, "Being in more than one family is a Premium extra. It's handy for the grandparents' house or a co-parent's home."); }
export function gateAdd(kind) { const f = FREE_ADD[kind]; if (!f) return true; const [ok, why] = f(); return gate(ok, why); }
export function PlanCard() {
  const PLAN = G.PLAN;
  if (!G.SESSION || !G.TRIBE || G.TRIBE === "SAMPLE" || !PLAN) return null;
  const st = PLAN.status, d = trialDays();
  let head, sub, btn = null;
  const up = () => G.BILLING ? <PlanButtons /> : <span className="small">Premium checkout opens soon.</span>;
  const manage = label => G.BILLING && PLAN.stripe_customer_id ? <PortalBtn label={label} /> : null;
  if (st === "comped") { head = "Premium"; sub = "On the house. Enjoy every extra."; }
  else if (st === "active") { head = "Premium"; sub = PLAN.current_period_end ? "Renews " + fmtDay(ymd(new Date(PLAN.current_period_end))) : "Thanks for being Premium."; btn = manage("Manage billing"); }
  else if (st === "past_due") { head = "Premium"; sub = "Your last payment didn't go through. Update your card to keep Premium."; btn = manage("Update card"); }
  else if (st === "trialing" && d > 0) { head = "Premium trial"; sub = (d === 1 ? "1 day left" : d + " days left") + ". Pick a plan to keep Premium."; btn = up(); }
  else { head = "Free plan"; sub = "Every feature, in an everyday version."; btn = up(); }
  return <><SecHead label="Your plan" /><div className="paper col" style={{ padding: 16, gap: 10 }}><div className="between" style={{ gap: 10, flexWrap: "wrap" }}><span className="col"><b style={{ fontWeight: 600, fontSize: 17 }}>{head}</b><span className="small">{sub}</span></span>{head === "Free plan" ? null : <span className="tag"><Ico n="star" s={13} sw={2.2} /> Premium</span>}</div>{btn ? <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{btn}</div> : null}</div></>;
}

/* ---------- search across everything ---------- */
function searchIndex() {
  const out = [], add = (k, title, sub, attrs) => { if (title) out.push({ k, title: String(title), sub: sub || "", attrs, hay: (title + " " + (sub || "")).toLowerCase() }); };
  const ent = (kind, id) => ({ "data-act": "ent-edit", "data-kind": kind, "data-id": id });
  S.events.forEach(e => add("Plan", e.title, [e.date ? fmtDayW(e.date) : "", e.allDay ? "All day" : fmtT(e.start), e.repeat ? repLabel(e.repeat) : "", e.place, e.note].filter(Boolean).join(" · "), { "data-act": "event", "data-id": e.id, "data-day": e.date }));
  S.items.forEach(i => add("List", i.text, i.list || "Groceries", { "data-go": "lists" }));
  S.notes.forEach(n => add("Fridge", n.text, "Note on the fridge", { "data-go": "today" }));
  S.chores.forEach(c => add("Chore", c.title, memName(c.member), { "data-go": "chores" }));
  S.routines.forEach(r => add("Routine", r.name, [memName(r.member), (r.steps || []).map(x => x.text).join(", ")].join(" · "), { "data-go": "routines" }));
  S.meds.forEach(m => add("Medicine", m.name, [memName(m.member), m.dose, (m.times || []).map(t => fmtT(fromHHMM(t))).join(", ")].filter(Boolean).join(" · "), ent("med", m.id)));
  S.health.forEach(h => add("Health", h.title, [memName(h.member), h.note].filter(Boolean).join(" · "), ent("record", h.id)));
  S.contacts.forEach(c => add("Contact", c.name, [c.phone, c.email, c.note].filter(Boolean).join(" · "), ent("contact", c.id)));
  S.docs.forEach(d => add("Document", d.title, [d.where, d.expires ? "expires " + fmtDay(d.expires) : "", d.note].filter(Boolean).join(" · "), ent("doc", d.id)));
  S.school.forEach(x => add("School", x.title, x.due ? "due " + fmtDay(x.due) : "", { "data-go": "school" }));
  S.home.forEach(x => add(x.kind === "bill" ? "Bill" : x.kind === "sub" ? "Subscription" : "Home", x.name, x.amount ? money(x.amount) : "", { "data-go": "home" }));
  S.trips.forEach(t => add("Trip", t.name, [t.where, t.start ? fmtDay(t.start) : ""].filter(Boolean).join(" · "), { "data-act": "trip-open", "data-id": t.id }));
  S.countdowns.forEach(c => add("Big day", c.title, c.date ? fmtDay(c.date) : "", ent("countdown", c.id)));
  Object.entries(S.meals || {}).forEach(([k, m]) => m && m.dish && add("Dinner", m.dish, fmtDayW(k), { "data-go": "menu" }));
  const si = S.sitter || {}; [["Address", si.address], ["Wi-Fi", si.wifi], ["House rules", si.rules], ["House notes", si.notes]].forEach(([l, v]) => v && add("House", l, v, { "data-go": "sitter" }));
  S.members.forEach(m => add("Person", m.name, m.status || "", { "data-act": "member-edit", "data-id": m.id }));
  return out;
}
function SearchSheet() {
  const [q, setQ] = useState("");
  const idx = useMemo(searchIndex, []);
  const hint = <p className="small" style={{ margin: "6px 0" }}>Plans, lists, medicine, documents, contacts, bills and more.</p>;
  const t = q.trim().toLowerCase(), words = t.split(/\s+/), hits = t ? idx.filter(x => words.every(w => x.hay.includes(w))).slice(0, 40) : [];
  return <div className="col" style={{ gap: 10 }}><div className="field"><label htmlFor="srch">Search everything</label><input id="srch" type="search" autoComplete="off" placeholder="Passport, dentist, Wi-Fi, milk…" autoFocus value={q} onChange={e => setQ(e.target.value)} /></div>
    <div className="searchres" id="srch-r">{!t ? hint : hits.length ? hits.map((x, i) => <button key={i} className="sr" {...x.attrs}><span className="k">{x.k}</span><span className="col grow" style={{ minWidth: 0 }}><b style={{ fontWeight: 500, overflowWrap: "anywhere" }}>{x.title}</b>{x.sub ? <span className="small" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.sub}</span> : null}</span></button>) : <p className="small" style={{ margin: "6px 0" }}>Nothing found for “{q.trim()}”.</p>}</div></div>;
}
export const searchSheet = () => openSheet(() => <SearchSheet />);

/* ---------- guided first-run setup ---------- */
export function SetupCard() {
  if (!G.SESSION || G.TRIBE === "SAMPLE" || store.get("ht-setup-hide-" + G.TRIBE)) return null;
  const steps = [
    [S.members.length > 1, "Add the people in your house", { "data-act": "member-new" }],
    [S.events.length > 0, "Add your first plan", { "data-act": "event-new" }],
    [S.items.length > 0, "Put something on the grocery list", { "data-go": "lists" }],
    [G.LOGINS.length > 1, "Invite your partner or family", { "data-act": "copy-code" }],
    [!!REM.row, "Turn on reminders", { "data-go": "family" }]
  ];
  const done = steps.filter(x => x[0]).length;
  if (done === steps.length) return null;
  return <div className="setup"><div className="between"><span className="col"><b style={{ fontWeight: 600, fontSize: 17 }}>Get your family set up</b><span className="small">{done} of {steps.length} done · about 2 minutes</span></span><button className="small" data-act="setup-hide" style={{ fontWeight: 600 }}>Hide</button></div>
    <div style={{ marginTop: 8 }}>{steps.map(([ok, t, a], i) => <button key={i} className={"setup-s " + (ok ? "done" : "")} {...(ok ? { disabled: true } : a)}><span className="bx">{ok ? <Tick /> : null}</span><span className="t grow">{t}</span>{ok ? null : <Ico n="fwd" s={16} sw={2} />}</button>)}</div></div>;
}

/* ---------- announcements from the HeyTribe team ---------- */
export function AnnCard() {
  return G.ANN.slice(0, 1).map(a => <div className="ann" key={a.id}><span className="lic" style={{ background: "var(--surface)", color: "var(--sage-ink)", width: 34, height: 34 }}><Mark w={18} /></span><span className="col grow" style={{ minWidth: 0, gap: 2 }}><b style={{ fontWeight: 600 }} data-no-tr="">{a.title}</b>{a.body ? <span className="small" style={{ fontSize: 14, lineHeight: 1.45 }} data-no-tr="">{a.body}</span> : null}{a.link ? <a className="small" href={a.link} target="_blank" rel="noopener" style={{ fontWeight: 600, color: "var(--sage-ink)" }}>Learn more</a> : null}</span><button className="iconbtn" data-act="ann-hide" data-id={a.id} aria-label="Dismiss" style={{ width: 30, height: 30 }}><Ico n="x" s={14} sw={2.2} /></button></div>);
}

/* ---------- co-parenting schedule ---------- */
export function custodySheet() {
  const c = S.custody || {}, ad = sorted(S.members).filter(m => m.style !== "kid" && m.style !== "baby");
  const opts = ad.map(m => <option key={m.id} value={m.id}>{m.name}</option>);
  openSheet(() => <form data-form="custody" className="col" style={{ gap: 14 }}><h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Co-parenting schedule</h2>
    <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.5 }}>Show whose time it is on the calendar and in the morning briefing.</p>
    <div className="grid2"><div className="field"><label htmlFor="cu-a">Parent</label><select id="cu-a" name="a" defaultValue={c.a || ad[0]?.id}>{opts}</select></div><div className="field"><label htmlFor="cu-b">Other parent</label><select id="cu-b" name="b" defaultValue={c.b || ad[1]?.id}>{opts}</select></div></div>
    <div className="field"><label htmlFor="cu-p">Schedule</label><select id="cu-p" name="pattern" defaultValue={c.pattern || "week"}>{CUSTODY.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
    <div className="grid2"><div className="field"><label htmlFor="cu-s">First day with the first parent</label><input id="cu-s" name="start" type="date" defaultValue={c.start || ymd(monday(new Date()))} required /></div><div className="field"><label htmlFor="cu-h">Handoff time</label><input id="cu-h" name="handoff" type="time" defaultValue={c.handoff || "18:00"} /></div></div>
    <div className="row" style={{ gap: 10 }}>{c.pattern ? <button type="button" className="btn ghost" data-act="custody-off">Turn off</button> : null}<button className="btn primary grow">Save</button></div></form>);
}

/* ---------- install on phone / computer (PWA) ---------- */
export function InstallCard() {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (standalone) return null;
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  let body;
  if (G.INSTALL_EVT) body = <><p className="small" style={{ margin: 0, lineHeight: 1.5 }}>Add HeyTribe to your {innerWidth < 1024 ? "home screen" : "computer"} so it opens like a regular app, full screen, with reminders.</p><div className="row"><button className="btn primary" data-act="install-app"><Ico n="download" s={17} /> Install HeyTribe</button></div></>;
  else if (ios) body = <ol className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (the square with an arrow).</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open HeyTribe from your home screen.</li></ol>;
  else if (android) body = <ol className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}><li>Open this page in <b>Chrome</b>.</li><li>Tap the <b>⋮</b> menu at the top right.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li></ol>;
  else body = <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>In Chrome or Edge, click the install icon at the right end of the address bar. On your phone, open www.heytribe.app/app and add it to your home screen.</p>;
  return <><SecHead label="Get the app" /><div className="paper col" style={{ padding: 16, gap: 10 }}><b style={{ fontWeight: 600 }}>Put HeyTribe on your {ios || android ? "phone" : "device"}</b>{body}</div></>;
}

/* ---------- reminders ---------- */
export function RemindersCard() {
  if (!G.SESSION || G.TRIBE === "SAMPLE") return null;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  let body;
  if (!REM.ok) body = ios && !standalone ? <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>To get reminders on iPhone, add HeyTribe to your Home Screen: tap the Share button, then <b>Add to Home Screen</b>. Open HeyTribe from there and turn reminders on.</p> : <p className="small" style={{ margin: 0 }}>This browser can't show reminders. Try Chrome, Edge, Firefox or Safari.</p>;
  else if (!REM.row) body = <><p className="small" style={{ margin: 0, lineHeight: 1.5 }}>Get a nudge on this {innerWidth < 1024 ? "phone" : "computer"} before plans, when medicine is due, for bills and school forms, and on big days.</p><div className="row" style={{ gap: 8 }}><button className="btn primary" data-act="rem-on"><Ico n="bellr" s={17} /> Turn on reminders</button></div></>;
  else { const pr = REM.row.prefs || {}; body = <><div className="chips" style={{ marginTop: 0 }}>{REM_TYPES.map(([k, l]) => <button key={k} className={"chip plain " + (pr[k] !== false ? "on" : "")} data-act="rem-pref" data-k={k} aria-pressed={pr[k] !== false}>{l}</button>)}</div>
    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><button className="btn ghost" data-act="rem-test">Send a test</button><button className="btn ghost" data-act="rem-off">Turn off on this device</button></div></>; }
  return <><SecHead label="Reminders" /><div className="paper col" style={{ padding: 16, gap: 10 }}><div className="between"><b style={{ fontWeight: 600 }}>{REM.row ? "On for this device" : "Phone reminders"}</b>{REM.row ? <span className="tag"><Ico n="bellr" s={13} sw={2} /> On</span> : null}</div>{body}</div></>;
}

/* ---------- sitter link (read-only, no login) and calendar subscription ---------- */
export async function sitterLinkSheet() {
  const cur = await G.sb.from("sitter_links").select("token, expires_at").eq("tribe_code", G.TRIBE).maybeSingle();
  const live = cur.data && new Date(cur.data.expires_at) > new Date() ? cur.data : null;
  const url = t => location.origin + "/sitter/?t=" + t;
  openSheet(() => <div className="col" style={{ gap: 14 }}>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Share with a sitter</h2>
    <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.5 }}>A private link that shows the care sheet: kids, allergies, medicine, bedtime routines, emergency contacts and house notes. No app or login needed. Health records, documents and everything else stay private.</p>
    {live ? <div className="paper col" style={{ padding: 14, gap: 8 }}><span className="eyebrow">Link is on until {fmtDay(ymd(new Date(live.expires_at)))}</span><span className="small" style={{ overflowWrap: "anywhere" }} data-no-tr="">{url(live.token)}</span>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><button className="btn primary" data-act="copy" data-text={url(live.token)}><Ico n="copy" s={17} /> Copy link</button><button className="btn ghost" data-act="sitter-stop">Turn off</button></div></div> : null}
    <div className="col" style={{ gap: 8 }}><span className="eyebrow">{live ? "Make a new link" : "How long should it work?"}</span><div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{[[1, "Tonight"], [2, "2 days"], [7, "A week"], [30, "A month"]].map(([d, l]) => <button key={d} className="chip plain" data-act="sitter-make" data-days={d}>{l}</button>)}</div></div>
  </div>);
}
export async function calSubSheet(reset) {
  const r = await G.sb.rpc("calendar_link", { p_code: G.TRIBE, p_reset: !!reset });
  if (r.error) { toast("Couldn't make a calendar link. Try again."); return; }
  const https = location.origin + "/api/calendar?t=" + r.data, webcal = https.replace(/^https?:/, "webcal:");
  openSheet(() => <div className="col" style={{ gap: 14 }}>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Add to your calendar</h2>
    <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.5 }}>See the family's plans, trips and big days in Google, Apple or Outlook calendar. It updates on its own, about every few hours.</p>
    <div className="col" style={{ gap: 8 }}><a className="btn primary" href={webcal}><Ico n="cal" s={17} /> Add to Apple or Outlook</a>
      <a className="btn ghost" href={"https://calendar.google.com/calendar/r?cid=" + encodeURIComponent(webcal)} target="_blank" rel="noopener">Add to Google Calendar</a>
      <button className="btn ghost" data-act="copy" data-text={https}><Ico n="copy" s={17} /> Copy the link</button></div>
    <p className="small" style={{ margin: 0, lineHeight: 1.45 }}>Anyone with this link can see your plans. If it gets shared by mistake, <button className="small" data-act="cal-reset" style={{ fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>make a new link</button> and the old one stops working.</p></div>);
}

/* ---------- who has access: approve requests, roles, remove people ---------- */
export function AccessCard() {
  if (!G.SESSION || !G.TRIBE || G.TRIBE === "SAMPLE" || !G.LOGINS.length) return null;
  const parent = isParent(), pend = G.LOGINS.filter(l => l.status === "pending"), act = G.LOGINS.filter(l => l.status === "active");
  const who = l => { const m = l.member_id && mem(l.member_id); return m ? m.name : l.email.split("@")[0]; };
  return <><SecHead label="Who has access" /><div className="paper col" style={{ padding: "6px 16px 12px" }}>
    {pend.map(l => <div key={l.user_id} className="lrow" style={{ flexWrap: "wrap", gap: 10 }}><span className="lic" style={{ background: "var(--m-sand-bg)", color: "var(--sand-ink)" }}><Ico n="users" s={18} /></span><span className="col grow" style={{ minWidth: 160 }}><b style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{l.email}</b><span className="small">wants to join</span></span>{parent ? <span className="row" style={{ gap: 6, flexWrap: "wrap" }}><button className="chip plain on" data-act="login-approve" data-u={l.user_id} data-role="family">Approve</button><button className="chip plain" data-act="login-approve" data-u={l.user_id} data-role="parent">As a parent</button><button className="chip plain" data-act="login-remove" data-u={l.user_id}>Decline</button></span> : <span className="small">a parent can approve</span>}</div>)}
    {act.map(l => <div key={l.user_id} className="lrow"><span className="col grow" style={{ minWidth: 0 }}><b style={{ fontWeight: 500, overflowWrap: "anywhere" }}>{who(l)}{l.is_me ? <> <span className="hand" style={{ fontSize: 15, color: "var(--sage-ink)" }}>you</span></> : null}</b><span className="small" style={{ overflowWrap: "anywhere" }}>{l.email}</span></span><span className={"tag " + (l.role === "parent" ? "" : "muted")}>{l.role === "parent" ? "Parent" : "Family"}</span>{parent && !l.is_me ? <button className="iconbtn" data-act="login-menu" data-u={l.user_id} aria-label={"Manage " + l.email} style={{ width: 34, height: 34 }}><Ico n="gear" s={16} /></button> : null}</div>)}
    <p className="small" style={{ margin: "8px 0 0", lineHeight: 1.45 }}>{parent ? "New people who use your invite code wait here until a parent approves them. Parents can approve, remove people and delete the family." : "Parents approve new people and manage access."}</p></div></>;
}

/* ---------- support ---------- */
export function SupportCard() {
  if (!G.SESSION || G.TRIBE === "SAMPLE") return null;
  const L = SUP.list || [];
  return <><SecHead label="Help and support" /><div className="paper col" style={{ padding: L.length ? "6px 16px 14px" : 16, gap: 10 }}>
    {L.length ? <div className="col">{L.slice(0, 5).map(t => <button key={t.id} className="tk-row" data-act="tk-open" data-id={t.id}>{tkUnread(t) ? <span className="tk-dot" aria-label="New reply"></span> : null}<span className="col grow" style={{ minWidth: 0 }}><b style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.subject}</b><span className="small"><span data-no-tr="">#{t.number}</span> · {tkState(t)}</span></span><Ico n="fwd" s={16} sw={2} /></button>)}</div> : <p className="small" style={{ margin: 0 }}>Stuck, found a bug or have an idea? Write to us and a real person will answer, right here in the app.</p>}
    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><button className="btn ghost" data-act="tk-new"><Ico n="note" s={18} /> Contact support</button><button className="btn ghost" data-act="tk-report">Report a problem</button><a className="btn ghost" href="/help.html" target="_blank" rel="noopener">Help center</a></div></div></>;
}
// Report something someone shared, or someone's behavior (store rules for shared content). Goes to the support desk.
export function reportSheet() {
  G.errs["tk-err"] = "";
  openSheet(() => <form data-form="ticket" className="col" style={{ gap: 14 }}>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Report a problem</h2>
    <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>Tell us about something a person shared or did in HeyTribe that shouldn't be there. We read every report, usually within a day. Parents can also remove someone right away under Who has access.</p>
    <input type="hidden" name="category" value="other" /><input type="hidden" name="report" value="1" />
    <input type="hidden" name="subject" value="Report" />
    <div className="field"><label htmlFor="rp-b">What happened?</label><textarea id="rp-b" name="body" rows={5} maxLength={5000} required placeholder="Who shared it, where it is in the app, and what's wrong"></textarea></div>
    <p className="form-err small" id="tk-err" role="alert">{G.errs["tk-err"]}</p>
    <button className="btn primary" id="tk-go" disabled={!!G.busy["tk-go"]}>{G.busy["tk-go"] || "Send report"}</button></form>);
}
function TicketNew({ cat: cat0 }) {
  const [cat, setCat] = useState(cat0 || "question");
  return <form data-form="ticket" className="col" style={{ gap: 14 }}>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Contact support</h2>
    <p className="small" style={{ margin: 0 }}>We usually answer within a day. You'll see our reply under Family &amp; settings.</p>
    <div className="col" style={{ gap: 6 }}><span className="eyebrow">What's it about?</span><div className="chips" style={{ marginTop: 0 }}>{TK_CATS.map(([k, l]) => <button key={k} type="button" className={"chip plain " + (k === cat ? "on" : "")} data-tk-cat={k} onClick={() => setCat(k)}>{l}</button>)}</div><input type="hidden" name="category" value={cat} /></div>
    <div className="field"><label htmlFor="tk-s">Subject</label><input id="tk-s" name="subject" maxLength={120} placeholder="A few words, like “Calendar won't load”" /></div>
    <div className="field"><label htmlFor="tk-b">Message</label><textarea id="tk-b" name="body" rows={5} maxLength={5000} required placeholder="What happened, and what did you expect?"></textarea></div>
    <p className="form-err small" id="tk-err" role="alert">{G.errs["tk-err"]}</p>
    <button className="btn primary" id="tk-go" disabled={!!G.busy["tk-go"]}>{G.busy["tk-go"] || "Send"}</button></form>;
}
export function ticketNewSheet(cat) { G.errs["tk-err"] = ""; openSheet(() => <TicketNew cat={cat} />); }
function TicketThread({ t, msgs }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, []);
  const when = d => { const x = new Date(d); return fmtDay(ymd(x)) + ", " + fmtT(x.getHours() * 60 + x.getMinutes()); };
  return <div className="col" style={{ gap: 14 }}>
    <div><span className="small" data-no-tr="">#{t.number}</span><h2 className="serif" style={{ fontSize: 26, margin: "2px 0 0", overflowWrap: "anywhere" }}>{t.subject}</h2></div>
    <div className="tk-thread" id="tk-thread" ref={ref}>{msgs.map((m, i) => <div key={i} className={"tk-msg " + (m.author === "customer" ? "me" : "team")}><span data-no-tr="">{m.body}</span><small>{m.author === "customer" ? "You" : "HeyTribe support"} · {when(m.created_at)}</small></div>)}</div>
    <form data-form="ticket-reply" data-id={t.id} className="col" style={{ gap: 10 }}>
      <div className="field"><label htmlFor="tk-r">{t.status === "resolved" ? "Still need help? Reply to reopen" : "Reply"}</label><textarea id="tk-r" name="body" rows={3} maxLength={5000} required></textarea></div>
      <button className="btn primary" disabled={!!G.busy["tk-reply"]}>Send reply</button></form></div>;
}
export async function ticketSheet(id) {
  const t = (SUP.list || []).find(x => x.id === id); if (!t) return;
  const r = await G.sb.from("ticket_messages").select("author, body, created_at").eq("ticket_id", id).order("created_at");
  openSheet(() => <TicketThread t={t} msgs={r.data || []} />);
  if (tkUnread(t)) { t.customer_seen_at = new Date().toISOString(); G.sb.rpc("ticket_seen", { p_ticket: id }).then(() => { }, () => { }); render(); }
}

/* ---------- countdowns ---------- */
export function CountdownRow() {
  const list = countdownsUpcoming();
  return <div className="cdrow">{list.map(({ c, d, n }) => { const tone = COLORS.includes(c.tone) ? c.tone : "sage";
    return <button key={c.id} className={"cd " + (n === 0 ? "cd-today" : "")} data-act="ent-edit" data-kind="countdown" data-id={c.id} style={{ background: `var(--m-${tone}-bg)` }}>
      <span className="cd-face">{c.member && c.member !== "all" ? <Face m={mem(c.member)} size={26} /> : null}</span>
      <span className="cd-n tabular">{n === 0 ? "Today!" : n}</span>
      <span className="cd-u">{n === 0 ? "it's here" : n === 1 ? "day to go" : "days to go"}</span>
      <span className="cd-t">{c.title}</span>
      <span className="cd-d">{fmtDayW(d)}{c.yearly ? " · yearly" : ""}</span></button>; })}
    <button className="cd cd-add" data-act="ent-new" data-kind="countdown"><Ico n="plus" s={22} sw={2} /><span className="cd-t">{list.length ? "Add another" : "Add a countdown"}</span><span className="cd-d">Birthdays, trips, the last day of school</span></button></div>;
}

/* ---------- Today layout sheet ---------- */
function LayoutSheet() {
  const L = layoutOf();
  const Sw = ({ on, act, k, label }) => <button className={"tsw " + (on ? "on" : "")} role="switch" aria-checked={on} data-act={act} data-k={k} aria-label={"Show " + label}><i></i></button>;
  return <>
    <div className="col" style={{ gap: 4 }}><h2 className="serif" style={{ fontSize: 28, margin: 0 }}>Your Today screen</h2><p className="small" style={{ margin: "2px 0 12px" }}>Pick what shows and in what order. This only changes your view, {memName(meId())}.</p></div>
    <div className="lay-r"><span className="lay-i"><Ico n="sun" s={17} sw={2} /></span><b className="grow">Morning briefing</b><Sw on={L.brief} act="lay-brief" k="brief" label="Morning briefing" /></div>
    <span className="eyebrow" style={{ display: "block", margin: "16px 0 6px" }}>Sections</span>
    {L.order.map((k, i) => { const d = HSECS.find(x => x[0] === k), on = !L.hidden.includes(k);
      return <div key={k} className={"lay-r " + (on ? "" : "off")}><span className="lay-i"><Ico n={d[2]} s={17} sw={2} /></span><b className="grow">{d[1]}</b>
        <button className="iconbtn sm" data-act="lay-move" data-k={k} data-dir="-1" aria-label={`Move ${d[1]} up`} disabled={i === 0}><Ico n="up" s={16} sw={2.2} /></button>
        <button className="iconbtn sm" data-act="lay-move" data-k={k} data-dir="1" aria-label={`Move ${d[1]} down`} disabled={i === L.order.length - 1}><Ico n="down" s={16} sw={2.2} /></button>
        <Sw on={on} act="lay-sec" k={k} label={d[1]} /></div>; })}
    <span className="eyebrow" style={{ display: "block", margin: "16px 0 6px" }}>At a glance cards</span>
    <div className="lay-grid">{GPANELS.map(([k, l]) => { const on = !L.panels.includes(k); return <div key={k} className={"lay-r sm " + (on ? "" : "off")}><b className="grow">{l}</b><Sw on={on} act="lay-panel" k={k} label={l} /></div>; })}</div>
    <div className="row" style={{ gap: 10, marginTop: 18 }}><button className="btn ghost grow" data-act="lay-reset">Reset to default</button><button className="btn primary grow" data-act="lay-done">Done</button></div>
  </>;
}
export function layoutSheet() { if (G.sheet && G.sheet.cls === "lay") { render(); return; } openSheet(() => <LayoutSheet />, { cls: "lay" }); }

/* ---------- copy fallback ---------- */
function CopyBox({ t }) {
  const ref = useRef(null);
  useEffect(() => { const ta = ref.current; if (ta) { ta.focus(); ta.select(); } }, []);
  return <><h2 className="serif" style={{ fontSize: 24, margin: "0 0 10px" }}>Copy this</h2><textarea id="copybox" ref={ref} readOnly rows={10} style={{ width: "100%", border: "1.5px solid var(--line)", borderRadius: 14, padding: 12, fontSize: 14, background: "var(--surface)" }} defaultValue={t}></textarea><p className="small">Press and hold to select it all, then copy.</p></>;
}
export async function copyText(t, ok) {
  try { await navigator.clipboard.writeText(t); toast(ok || "Copied"); }
  catch (e) { openSheet(() => <CopyBox t={t} />); }
}
