// Every tap and form in the app. Buttons carry data-act (or data-go), forms carry data-form; one listener handles each.
import { useState } from "react";
import { S, G, UI, EMPTY, P, render, store, toast, openSheet, closeSheet, clearHash, go, mem, meId, meKey, memName, sorted,
  todayKey, nowMin, ymd, addDays, monday, dowIdx, fromYmd, fromHHMM, DOW_LONG, uid, okColor, okHex, SKINS, HAIRS,
  knownTribes, rememberTribe, forgetTribe, applyTheme, lang, uploadFile, setErr, setBusy } from "./core.js";
import { Ico, Face } from "./ui.jsx";
import { REPEATS, billState, layoutOf, HSECS, limited } from "./logic.js";
import { W, writeErr, babyWrite, tripWrite } from "./write.js";
import { connect, afterLogin, recordTerms, unsubAll } from "./boot.jsx";
import { loadMemberships, setMe, manageLogin, exportData, loadTickets, remindersOn, remindersOff, REM } from "./services.js";
import { upsell, gate, gateAdd, gateTribes, searchSheet, custodySheet, sitterLinkSheet, calSubSheet, ticketNewSheet, reportSheet,
  ticketSheet, layoutSheet, copyText } from "./cards.jsx";
import { oauthGo } from "./auth.jsx";
import { track } from "../lib/analytics.js";
import { eventSheet, eventNewSheet, choreSheet, memberSheet, moreSheet, kidPick, lunchSheet, sitterInfoSheet, openEditor, ENT } from "./sheets.jsx";
import { htSheet, htCommit, htUnderstand, htAnswer, htReset, aiConsent } from "./ht.jsx";
import { listNames, sectionFor } from "./views/Plan.jsx";
import { careText } from "./views/Home.jsx";

const TONES = ["white", "sage", "rose", "blue", "sand"];
const APP_URL = () => location.origin + "/app/";
const title28 = { fontSize: 28, margin: 0 };

function saveLayout(L) { const m = mem(meId()); if (!m) return; m.layout = { order: L.order, hidden: L.hidden, panels: L.panels, brief: L.brief }; render(); layoutSheet(); W.upd("members/" + m.id, { layout: m.layout }); }

/* small sheets whose pickers need their own state */
function NoteForm({ n }) {
  const [tone, setTone] = useState(n ? (n.tone || "white") : "white");
  return <form data-form="note" data-id={n ? n.id : undefined} className="col" style={{ gap: 14 }}>
    <h2 className="serif" style={title28}>{n ? "Note" : "Stick a note up"}</h2>
    <div className="field"><label htmlFor="nt-t">Note</label><textarea id="nt-t" name="text" rows={3} maxLength={140} required defaultValue={n ? n.text : undefined} placeholder={n ? undefined : "Spirit week: wear green Friday"} autoFocus={!n}></textarea></div>
    <div className="field"><label>Paper</label><div className="swatches">{TONES.map(t => <button key={t} type="button" className={"sw " + (t === tone ? "on" : "")} data-pick="tone" data-v={t} style={{ background: `var(--note-${t})`, borderColor: "var(--line)" }} aria-label={t} onClick={() => setTone(t)}></button>)}</div></div><input type="hidden" name="tone" value={tone} />
    {n ? <div className="row" style={{ gap: 10 }}><button type="button" className="btn danger" data-act="note-del" data-id={n.id}><Ico n="trash" s={18} /> Take down</button><button className="btn primary grow">Save</button></div> : <button className="btn primary">Stick it up</button>}</form>;
}
function StatusForm({ m }) {
  const [v, setV] = useState(m.status || "");
  return <form data-form="status" data-id={m.id} className="col" style={{ gap: 14 }}><div className="row"><Face m={m} size={44} /><h2 className="serif" style={title28}>Where's {m.name}?</h2></div>
    <div className="chips">{["home", "work", "school", "out", "on the way"].map(s => <button key={s} type="button" className="chip plain" data-status={s} onClick={e => { setV(s); const f = e.currentTarget.form; setTimeout(() => f && f.requestSubmit(), 0); }}>{s}</button>)}</div>
    <div className="field"><label htmlFor="st-t">Or type it</label><input id="st-t" name="status" maxLength={20} value={v} onChange={e => setV(e.target.value)} /></div><button className="btn primary">Update</button></form>;
}
const Confirm = ({ title, body, keep, yes }) => <div className="col" style={{ gap: 14 }}><h2 className="serif" style={title28}>{title}</h2><p style={{ margin: 0, color: "var(--muted)" }}>{body}</p><div className="row" style={{ gap: 10 }}><button className="btn ghost grow" data-act="close">{keep}</button>{yes}</div></div>;
const payNote = "Any Premium payment through heytribe.app stops automatically.";

/* ---------- clicks ---------- */
const NO_DB = ["close","terms-agree","ai-yes","ai-no","ai-toggle","calday","calweek","mealweek","list","chore-who","who","more","kid-pick","kid-go","kid-exit","onboard","back-tribe","copy","copy-code","copy-care","trip-open","auth-mode","try-sample","sample-exit","sign-out","lang","upgrade","billing-portal","tk-new","tk-report","tk-open","pending-check","pending-cancel","export-data","delete-account","sitter-link","sitter-make","sitter-stop","cal-sub","cal-reset","rem-on","rem-off","rem-pref","rem-test","search","theme","setup-hide","ann-hide","install-app","oauth"];
export async function onClick(e) {
  const g = e.target.closest("[data-go]"); if (g) { closeSheet(); if (g.dataset.trip) { UI.trip = g.dataset.trip; } go(g.dataset.go); return; }
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  const id = b.dataset.id, act = b.dataset.act, sb = G.sb, TRIBE = G.TRIBE;
  if (!NO_DB.includes(act) && !G.db) return;
  switch (act) {
    case "close": closeSheet(); break;
    case "install-app": { const ev = G.INSTALL_EVT; if (!ev) break; G.INSTALL_EVT = null; try { await ev.prompt(); await ev.userChoice; } catch (_) { } render(); break; }
    case "lang": if (window.HTi18n) window.HTi18n.set(b.dataset.l); break;
    case "oauth": oauthGo(b.dataset.p); break;
    case "auth-mode": { UI.auth = b.dataset.mode; UI.authErr = ""; const em = document.getElementById("au-email"); if (em) UI.authEmail = em.value; render(); break; }
    case "sign-out": closeSheet(); await sb.auth.signOut(); break;
    case "auth-change-pw": closeSheet(); UI.auth = "reset"; UI.authErr = ""; S.status = "auth"; render(); break;
    case "sample-exit": { const back = G.SESSION ? (knownTribes()[0]?.code) : null; if (back) { UI.view = "today"; connect(back); } else { G.db.reset(); G.TRIBE = null; UI.auth = "signup"; S.status = "auth"; render(); } break; }
    case "more": moreSheet(); break;
    case "copy": copyText(b.dataset.text, "Copied"); break;
    /* tribes */
    case "onboard": UI.onboard = b.dataset.mode || null; S.status = G.SESSION ? "welcome" : "auth"; if (!G.SESSION) UI.auth = "signup"; closeSheet(); window.scrollTo(0, 0); render(); break;
    case "back-tribe": UI.onboard = null; S.status = "ready"; render(); break;
    case "try-sample": UI.onboard = null; UI.view = "today"; clearHash(); connect("SAMPLE"); break;
    case "switch-tribe": UI.onboard = null; UI.view = "today"; closeSheet(); connect(b.dataset.code); break;
    case "leave-tribe": openSheet(() => <Confirm title={`Leave ${S.tribe?.name || "this tribe"}?`} body={<>Your family keeps everything. You can come back any time with the invite code <b className="sel">{TRIBE}</b>.</>} keep="Keep it" yes={<button className="btn dark grow" data-act="leave-yes">Remove</button>} />); break;
    case "leave-yes": closeSheet(); if (G.SESSION && TRIBE !== "SAMPLE") await sb.rpc("leave_tribe", { p_code: TRIBE }); forgetTribe(TRIBE); store.del("ht-tribe"); unsubAll(); G.TRIBE = null; Object.assign(S, EMPTY()); UI.onboard = null; if (G.SESSION) { S.status = "loading"; render(); afterLogin(); } else { S.status = "welcome"; render(); } break;
    case "copy-code": track("invite_sent", { method: "copy" }); copyText(`Join our family on HeyTribe! Open ${APP_URL()} and tap “Join with an invite code”. Our code is ${TRIBE}.`, "Invite copied"); break;
    case "tribe-rename": openSheet(() => <form data-form="tribe-name" className="col" style={{ gap: 14 }}><h2 className="serif" style={title28}>Rename your tribe</h2><div className="field"><label htmlFor="tn-n">Family name</label><input id="tn-n" name="name" maxLength={40} defaultValue={S.tribe?.name || ""} required autoFocus /></div><button className="btn primary">Save</button></form>); break;
    /* hey tribe */
    case "ht": htSheet(); break;
    case "ht-commit": htCommit(); break;
    case "terms-agree": closeSheet(); await recordTerms("prompt"); toast("Thanks"); break;
    case "ai-yes": case "ai-no": htAnswer(act === "ai-yes"); break;
    case "ai-toggle": store.set("ht-ai-ok", aiConsent() === true ? "no" : "yes"); toast(aiConsent() ? "AI is on for Hey Tribe" : "AI is off. Hey Tribe uses the built-in reader."); render(); break;
    case "ht-reset": htReset(); break;
    /* calendar */
    case "event": eventSheet(id, b.dataset.day); break;
    case "event-new": eventNewSheet(b.dataset.day); break;
    case "event-edit": closeSheet(); eventNewSheet(null, id); break;
    case "event-skip": { const ev = S.events.find(x => x.id === id); if (ev) { W.upd("events/" + id, { skip: { [b.dataset.day]: true } }); } closeSheet(); toast("Skipped that day"); break; }
    case "event-del": W.del("events/" + id); closeSheet(); toast("Deleted"); break;
    case "calday": UI.calDay = b.dataset.day; render(); break;
    case "calweek": UI.calWeek += +b.dataset.dir; UI.calDay = ymd(addDays(monday(new Date()), UI.calWeek * 7 + (UI.calWeek === 0 ? dowIdx(new Date()) : 0))); render(); break;
    /* chores */
    case "chores-of": UI.choreMember = id; go("chores"); break;
    case "chore-who": UI.choreMember = id; render(); break;
    case "chore-new": choreSheet(); break;
    case "chore-edit": choreSheet(id); break;
    case "chore-del": W.del("chores/" + id); closeSheet(); toast("Chore removed"); break;
    case "stamp": { const c = S.chores.find(x => x.id === id); if (!c) break; const k = b.dataset.day, v = !(c.done && c.done[k]);
      c.done = { ...(c.done || {}), [k]: v }; render(); W.upd("chores/" + id, { done: { [k]: v } }); if (v) toast("Stamped ★"); break; }
    case "reward": { const m = mem(UI.choreMember); if (!m) break; if (!gate(false, "Reward jars with a goal for each kid are a Premium extra.")) break; openSheet(() => <form data-form="reward" className="col" style={{ gap: 14 }}><h2 className="serif" style={title28}>{m.name}'s reward</h2>
      <div className="field"><label htmlFor="rw-t">Saving up for</label><input id="rw-t" name="reward" maxLength={40} defaultValue={m.reward || ""} placeholder="Movie night + popcorn" autoFocus required /></div>
      <div className="field"><label htmlFor="rw-g">Stars needed this week</label><input id="rw-g" name="goal" type="number" min="1" max="99" defaultValue={Number(m.goal) || 20} /></div><button className="btn primary">Save</button></form>); break; }
    /* routines / generic person filter */
    case "who": UI.who = id; render(); break;
    case "rstep": { const r = S.routines.find(x => x.id === id); if (!r) break; const k = todayKey(), s = b.dataset.step, v = !((r.done && r.done[k] || {})[s]);
      r.done = { ...(r.done || {}), [k]: { ...((r.done && r.done[k]) || {}), [s]: v } }; render(); W.upd("routines/" + id, { done: { [k]: { [s]: v } } }); break; }
    /* lists */
    case "list": UI.list = b.dataset.name; render(); break;
    case "list-new": if (!gate(listNames().filter(n => !["Groceries", "Costco", "Pharmacy"].includes(n)).length < 1, "Free tribes get Groceries, Costco and Pharmacy plus one list of your own. Premium makes lists unlimited.")) break; openSheet(() => <form data-form="list" className="col" style={{ gap: 14 }}><h2 className="serif" style={title28}>New list</h2><div className="field"><label htmlFor="ls-n">Name</label><input id="ls-n" name="name" maxLength={20} placeholder="Hardware store" required autoFocus /></div><button className="btn primary">Create list</button></form>); break;
    case "item": { const it = S.items.find(x => x.id === id); if (!it) break; it.checked = !it.checked; render(); W.upd("items/" + id, { checked: it.checked }); break; }
    case "clear-checked": S.items.filter(i => i.checked && (i.list || "Groceries") === UI.list).forEach(i => W.del("items/" + i.id)); toast("Cleared"); break;
    /* menu */
    case "mealweek": if (!gate(UI.mealWeek + +b.dataset.dir === 0, "Planning ahead and looking back at past weeks are Premium extras.")) break; UI.mealWeek += +b.dataset.dir; render(); break;
    case "meal": { const k = b.dataset.day, d = fromYmd(k), cur = S.meals[k] || {};
      openSheet(() => <form data-form="meal" data-day={k} className="col" style={{ gap: 14 }}><h2 className="serif" style={title28}>{DOW_LONG[dowIdx(d)]} dinner</h2>
        <div className="field"><label htmlFor="ml-d">What's cooking</label><input id="ml-d" name="dish" maxLength={40} defaultValue={cur.dish || ""} placeholder="Tacos night" autoFocus /></div>
        {limited() ? <p className="small" style={{ margin: 0 }}>Ingredients for each dinner, sent to Groceries in one tap, come with Premium. <button type="button" className="small" data-act="upgrade" style={{ fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>Get Premium</button></p> : <><div className="field"><label htmlFor="ml-i">Ingredients (comma separated)</label><textarea id="ml-i" name="ingredients" rows={2} maxLength={300} placeholder="Tortillas, ground beef, cilantro, limes" defaultValue={cur.ingredients || ""}></textarea></div>
          <label className="row" style={{ gap: 10, fontWeight: 500 }} htmlFor="ml-add"><input type="checkbox" id="ml-add" name="addIng" style={{ width: 22, height: 22, accentColor: "var(--sage)" }} />Add the ingredients to Groceries</label></>}
        <div className="row" style={{ gap: 10 }}>{cur.dish ? <button type="button" className="btn danger" data-act="meal-clear" data-day={k}>Clear</button> : null}<button className="btn primary grow">Save</button></div></form>); break; }
    case "meal-clear": W.del("meals/" + b.dataset.day); closeSheet(); break;
    /* baby */
    case "baby-log": { const k = b.dataset.kind, now = nowMin(), by = meId();
      babyWrite(arr => { if (k === "sleep") { const open = arr.find(x => x.kind === "sleep" && x.end == null); if (open) { open.end = Math.max(now, open.at + 1); return arr; } return arr.concat([{ id: uid(), kind: "sleep", at: now, end: null, by }]); } return arr.concat([{ id: uid(), kind: k, at: now, by }]); });
      toast(k === "feed" ? "Feed logged" : k === "diaper" ? "Diaper logged" : "Sleep updated"); break; }
    case "baby-del": babyWrite(arr => arr.filter(x => x.id !== id)); break;
    /* health */
    case "med-give": { const m = S.meds.find(x => x.id === id); if (!m) break; const k = todayKey(), t = b.dataset.t, given = m.log && m.log[k] && m.log[k][t];
      const val = given ? null : { by: meId(), at: nowMin() };
      m.log = { ...(m.log || {}), [k]: { ...((m.log && m.log[k]) || {}), [t]: val } }; render(); W.upd("meds/" + id, { log: { [k]: { [t]: val } } }); if (val) toast("Logged as given"); break; }
    /* school */
    case "slip-toggle": { const x = S.school.find(s => s.id === id); if (!x) break; x.done = !x.done; render(); W.upd("school/" + id, { done: x.done }); if (x.done) toast("Marked signed"); break; }
    case "lunch-edit": lunchSheet(); break;
    /* sitter */
    case "sitter-edit": sitterInfoSheet(); break;
    case "copy-care": if (!gate(false, "Copying the whole care sheet in one tap is a Premium extra. The sitter link still shares it for free.")) break; copyText(careText(), "Care sheet copied"); break;
    /* home */
    case "bill-paid": { const x = S.home.find(s => s.id === id); if (!x) break; const st = billState(x), v = !st.paid; x.paid = { ...(x.paid || {}), [st.mk]: v }; render(); W.upd("home/" + id, { paid: { [st.mk]: v } }); if (v) toast("Marked paid"); break; }
    case "upkeep-done": { const x = S.home.find(s => s.id === id); if (!x) break; x.last = todayKey(); render(); W.upd("home/" + id, { last: x.last }); toast("Nice. Next reminder set"); break; }
    /* trips */
    case "trip-open": UI.trip = id; go("trip"); break;
    case "pack-toggle": tripWrite(UI.trip, "packing", arr => arr.map(x => x.id === id ? { ...x, packed: !x.packed } : x)); break;
    case "pack-del": tripWrite(UI.trip, "packing", arr => arr.filter(x => x.id !== id)); break;
    case "plan-del": tripWrite(UI.trip, "plan", arr => arr.filter(x => x.id !== id)); break;
    case "pack-basics": { const base = ["Toothbrushes", "Phone chargers", "Pajamas", "Medicines", "Snacks for the road", "Change of clothes", "Swimsuits", "Jackets"]; if (S.members.some(m => m.style === "baby")) base.push("Diapers and wipes", "Travel crib"); tripWrite(UI.trip, "packing", arr => arr.concat(base.filter(t => !arr.some(x => x.text === t)).map(t => ({ id: uid(), text: t, packed: false })))); break; }
    /* generic */
    case "ent-new": { if (!gateAdd(b.dataset.kind)) break; const pre = {}; if (b.dataset.who) pre.member = b.dataset.who; if (b.dataset.role) pre.role = b.dataset.role; openEditor(b.dataset.kind, null, pre); break; }
    case "ent-edit": openEditor(b.dataset.kind, id); break;
    case "ent-del": { const E = ENT[b.dataset.kind]; if (!E) break; W.del(E.col + "/" + id); closeSheet(); if (b.dataset.kind === "trip" && UI.view === "trip") go("trips"); toast("Deleted"); break; }
    /* fridge */
    case "note": { const n = S.notes.find(x => x.id === id); if (!n) break; openSheet(() => <NoteForm key={n.id} n={n} />); break; }
    case "layout": layoutSheet(); break;
    case "lay-done": closeSheet(); break;
    case "lay-reset": saveLayout({ order: HSECS.map(x => x[0]), hidden: [], panels: [], brief: true }); toast("Back to the default layout"); break;
    case "lay-brief": { const L = layoutOf(); L.brief = !L.brief; saveLayout(L); break; }
    case "lay-sec": { const L = layoutOf(), k = b.dataset.k; L.hidden = L.hidden.includes(k) ? L.hidden.filter(x => x !== k) : [...L.hidden, k]; saveLayout(L); break; }
    case "lay-panel": { const L = layoutOf(), k = b.dataset.k; L.panels = L.panels.includes(k) ? L.panels.filter(x => x !== k) : [...L.panels, k]; saveLayout(L); break; }
    case "lay-move": { const L = layoutOf(), k = b.dataset.k, i = L.order.indexOf(k), j = i + (+b.dataset.dir); if (i < 0 || j < 0 || j >= L.order.length) break; [L.order[i], L.order[j]] = [L.order[j], L.order[i]]; saveLayout(L); break; }
    case "attn-all": UI.allAttn = true; render(); break;
    case "note-new": if (!gate(S.notes.length < 10, "Free tribes can keep 10 notes on the fridge. Premium makes it unlimited.")) break; openSheet(() => <NoteForm key="new" />); break;
    case "note-del": W.del("notes/" + id); closeSheet(); toast("Taken down"); break;
    case "vote": { if (!S.poll) break; const me = meId(), i = +b.dataset.i; const opts = S.poll.options.map((o, j) => ({ label: o.label, votes: (o.votes || []).filter(v => v !== me).concat(j === i && !(o.votes || []).includes(me) ? [me] : []) }));
      S.poll = { ...S.poll, options: opts }; render(); W.set("poll/current", { question: S.poll.question, options: opts }); break; }
    case "poll-edit": openSheet(() => <form data-form="poll" className="col" style={{ gap: 14 }}><h2 className="serif" style={title28}>{S.poll ? "Edit poll" : "New poll"}</h2><div className="field"><label htmlFor="pl-q">Question</label><input id="pl-q" name="q" maxLength={60} defaultValue={S.poll?.question || ""} placeholder="Friday dinner?" required autoFocus /></div>
      <div className="field"><label htmlFor="pl-o">Choices, one per line</label><textarea id="pl-o" name="o" rows={4} maxLength={200} placeholder={"Tacos\nPizza"} required defaultValue={(S.poll?.options || []).map(o => o.label).join("\n")}></textarea></div>
      <span className="small">Changing the choices resets the votes.</span>{S.poll ? <div className="row" style={{ gap: 10 }}><button type="button" className="btn danger" data-act="poll-del">Remove poll</button><button className="btn primary grow">Save</button></div> : <button className="btn primary">Start poll</button>}</form>); break;
    case "poll-del": W.del("poll/current"); closeSheet(); break;
    case "status": { const m = mem(id); if (!m) break; openSheet(() => <StatusForm key={m.id} m={m} />); break; }
    /* people */
    case "setme": setMe(TRIBE, id); if (b.dataset.close) closeSheet(); render(); toast("Got it, " + memName(id)); break;
    case "member-new": if (!gate(S.members.length < 6, "Free tribes have room for 6 people. Premium makes room for everyone.")) break; memberSheet(); break;
    case "upgrade": upsell("Unlimited everything and every extra, for the whole family."); break;
    case "tk-new": ticketNewSheet(); break;
    case "tk-report": reportSheet(); break;
    case "pending-check": { const l = await loadMemberships(); if (l && l.length) { UI.view = "today"; connect(l[0].code); } else toast("Still waiting for a parent to approve you"); break; }
    case "pending-cancel": { for (const c of G.PENDING) await sb.from("memberships").delete().match({ tribe_code: c, user_id: G.SESSION.user.id }); G.PENDING = []; UI.onboard = null; S.status = "welcome"; render(); break; }
    case "login-approve": manageLogin(b.dataset.u, "approve", b.dataset.role); break;
    case "login-remove": manageLogin(b.dataset.u, "remove"); break;
    case "login-role": manageLogin(b.dataset.u, "role", b.dataset.role); break;
    case "login-menu": { const l = G.LOGINS.find(x => x.user_id === b.dataset.u); if (!l) break; openSheet(() => <div className="col" style={{ gap: 14 }}><h2 className="serif" style={{ fontSize: 26, margin: 0, overflowWrap: "anywhere" }}>{l.email}</h2><p style={{ margin: 0, color: "var(--muted)" }}>{l.role === "parent" ? "Parents can approve new people, manage access and delete the family." : "Family members can see and change everything in the family, but can't manage who has access."}</p><div className="col" style={{ gap: 8 }}>{l.role === "parent" ? <button className="btn ghost" data-act="login-role" data-u={l.user_id} data-role="family">Make them a family member</button> : <button className="btn ghost" data-act="login-role" data-u={l.user_id} data-role="parent">Make them a parent</button>}<button className="btn danger" data-act="login-remove" data-u={l.user_id}><Ico n="trash" s={17} /> Remove from the family</button></div><p className="small" style={{ margin: 0 }}>Removing someone takes away their access right away. Think about changing your invite code too: you can share a new one by starting fresh with a parent.</p></div>); break; }
    case "export-data": exportData(); break;
    case "search": searchSheet(); break;
    case "theme": store.set("ht-theme", b.dataset.t); applyTheme(); render(); break;
    case "setup-hide": store.set("ht-setup-hide-" + TRIBE, "1"); render(); break;
    case "ann-hide": { let gone = []; try { gone = JSON.parse(store.get("ht-ann-hide") || "[]"); } catch (err) { } gone.push(+b.dataset.id); store.set("ht-ann-hide", JSON.stringify(gone.slice(-50))); G.ANN = G.ANN.filter(a => a.id !== +b.dataset.id); render(); break; }
    case "custody": custodySheet(); break;
    case "custody-off": W.del("info/custody"); closeSheet(); toast("Co-parenting schedule turned off"); break;
    case "rem-on": remindersOn(); break;
    case "rem-off": remindersOff(); break;
    case "rem-pref": { if (!REM.row) break; const pr = { plans: true, meds: true, bills: true, school: true, countdowns: true, ...(REM.row.prefs || {}) }; pr[b.dataset.k] = !pr[b.dataset.k]; REM.row.prefs = pr; render(); await sb.from("push_subscriptions").update({ prefs: pr, member_id: meId() }).eq("endpoint", REM.ep); break; }
    case "rem-test": { const tok = (await sb.auth.getSession()).data.session?.access_token; const r = await fetch("/api/push-test", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + tok }, body: JSON.stringify({ endpoint: REM.ep }) }).catch(() => null); toast(r && r.ok ? "Test sent. It should pop up in a moment." : "Couldn't send a test right now."); break; }
    case "sitter-link": sitterLinkSheet(); break;
    case "sitter-make": { const r = await sb.rpc("make_sitter_link", { p_code: TRIBE, p_days: +b.dataset.days }); if (r.error) { toast("Couldn't make a link. Try again."); break; } await copyText(location.origin + "/sitter/?t=" + r.data.token, "Link copied. Send it to your sitter."); sitterLinkSheet(); break; }
    case "sitter-stop": await sb.rpc("stop_sitter_link", { p_code: TRIBE }); toast("Sitter link turned off"); sitterLinkSheet(); break;
    case "cal-sub": calSubSheet(false); break;
    case "cal-reset": calSubSheet(true); toast("New link made. The old one stopped working."); break;
    case "close-family": G.errs["cf-err"] = ""; openSheet(() => <form data-form="close-family" className="col" style={{ gap: 14 }}><h2 className="serif" style={title28}>Delete {S.tribe?.name || "this family"}?</h2><p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.5 }}>Everyone loses access right away, and everything in the family is erased within 30 days. This can't be undone. Download your data first if you want a copy. <span className="small" style={{ display: "block", marginTop: 8 }}>{payNote}</span></p><div className="field"><label htmlFor="cf-name">Type the family name to confirm</label><input id="cf-name" name="name" autoComplete="off" required /></div><ErrLine id="cf-err" /><button className="btn danger">Delete the family</button></form>); break;
    case "delete-account": G.errs["da-err"] = ""; openSheet(() => <form data-form="delete-account" className="col" style={{ gap: 14 }}><h2 className="serif" style={title28}>Delete your account?</h2><p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.5 }}>You'll be logged out and lose access to your families. Families where you're the only member are deleted too. Your login and data are erased within 30 days. <span className="small" style={{ display: "block", marginTop: 8 }}>{payNote}</span></p><div className="field"><label htmlFor="da-word">Type DELETE to confirm</label><input id="da-word" name="word" autoComplete="off" autoCapitalize="characters" required /></div><ErrLine id="da-err" /><button className="btn danger">Delete my account</button></form>); break;
    case "tk-open": ticketSheet(id); break;
    case "member-edit": memberSheet(id); break;
    case "member-del": { const m = mem(id); if (!m) break; openSheet(() => <Confirm title={`Remove ${m.name}?`} body="Their plans and chores stay, but show as “Someone”." keep="Keep" yes={<button className="btn dark grow" data-act="member-del-yes" data-id={m.id}>Remove</button>} />); break; }
    case "member-del-yes": W.del("members/" + id); closeSheet(); break;
    /* kid */
    case "kid-pick": kidPick(); break;
    case "kid-go": closeSheet(); UI.kid = id; go("kid"); break;
    case "kid-exit": go("today"); break;
  }
}
// form messages kept in G.errs, so they survive the screen being redrawn
export const ErrLine = ({ id }) => <p className="form-err small" id={id} role="alert">{G.errs[id]}</p>;

export function onChange(e) {
  const t = e.target;
  if (t.dataset && t.dataset.actChange === "driver") { const ev = S.events.find(x => x.id === t.dataset.id); if (ev) { ev.driver = t.value || null; W.upd("events/" + ev.id, { driver: t.value || null }); render(); } }
}

export function onKey(e) {
  if (e.key === "Escape" && G.sheet) { closeSheet(); return; }
  if (S.status !== "ready" || G.sheet) return; const tg = e.target.tagName; if (/INPUT|TEXTAREA|SELECT/.test(tg)) return;
  if (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); searchSheet(); }
}

/* ---------- forms ---------- */
export async function onSubmit(e) {
  const f = e.target.closest("form[data-form]"); if (!f) return; e.preventDefault();
  const v = Object.fromEntries(new FormData(f).entries()), kind = f.dataset.form, sb = G.sb, TRIBE = G.TRIBE;
  if (kind === "ht") { if (String(v.text || "").trim()) htUnderstand(v.text.trim()); return; }
  if (kind === "custody") {
    if (v.a === v.b) { toast("Pick two different parents."); return; }
    W.set("info/custody", { a: v.a, b: v.b, pattern: v.pattern, start: v.start, handoff: v.handoff || "" }); closeSheet(); toast("Schedule saved"); return;
  }
  if (kind === "close-family") {
    if (String(v.name || "").trim().toLowerCase() !== String(S.tribe?.name || "").trim().toLowerCase()) { setErr("cf-err", "That doesn't match the family name."); return; }
    const r = await sb.rpc("close_tribe", { p_code: TRIBE });
    if (r.error) { setErr("cf-err", "Couldn't delete the family. Only parents can do this."); return; }
    closeSheet(); forgetTribe(TRIBE); store.del("ht-tribe"); unsubAll(); G.TRIBE = null; Object.assign(S, EMPTY()); UI.onboard = null; S.status = "loading"; render(); toast("The family was deleted"); afterLogin(); return;
  }
  if (kind === "delete-account") {
    if (String(v.word || "").trim().toUpperCase() !== "DELETE") { setErr("da-err", "Type DELETE in capital letters."); return; }
    const r = await sb.rpc("request_account_deletion");
    if (r.error) { setErr("da-err", "Couldn't delete your account. Check your connection and try again."); return; }
    closeSheet(); await sb.auth.signOut(); toast("Your account is being deleted"); return;
  }
  if (kind === "ticket") {
    if (!String(v.body || "").trim()) { setErr("tk-err", "Write a short message first."); return; }
    setErr("tk-err", ""); setBusy("tk-go", "Sending…");
    const ctx = { report: v.report === "1" || undefined, view: UI.view, lang: lang(), plan: G.PLAN ? G.PLAN.status : null, device: innerWidth < 700 ? "phone" : innerWidth < 1024 ? "tablet" : "desktop", ua: navigator.userAgent.slice(0, 160), page: location.pathname };
    const r = await sb.rpc("create_ticket", { p_subject: v.subject || "", p_body: v.body, p_category: v.category || "question", p_tribe: TRIBE && TRIBE !== "SAMPLE" ? TRIBE : null, p_context: ctx });
    setBusy("tk-go", null);
    if (r.error) { setErr("tk-err", /too many/.test(r.error.message || "") ? "You've sent a lot of requests today. We'll get to them soon." : "Couldn't send that. Check your connection and try again."); return; }
    track("feedback_sent", { category: v.category || "question" }); closeSheet(); toast("Sent! Request #" + r.data.number + ". We'll reply here."); await loadTickets(); render(); return;
  }
  if (kind === "ticket-reply") {
    if (!String(v.body || "").trim()) return;
    setBusy("tk-reply", "1");
    const r = await sb.rpc("ticket_reply", { p_ticket: f.dataset.id, p_body: v.body });
    setBusy("tk-reply", null);
    if (r.error) { toast("Couldn't send that. Try again."); return; }
    await loadTickets(); ticketSheet(f.dataset.id); toast("Reply sent"); return;
  }
  if (!G.db) return;
  const by = meId();
  switch (kind) {
    case "auth-signin": case "auth-signup": case "auth-forgot": case "auth-reset": {
      UI.authEmail = (v.email || "").trim(); if (kind === "auth-signin" && UI.authEmail.toLowerCase() === "admin") UI.authEmail = "admin@kopimore.com";
      UI.authErr = ""; setBusy("au-go", "One moment…");
      const fail = msg => { UI.authErr = msg; setBusy("au-go", null); };
      const friendly = e => /invalid login/i.test(e?.message || "") ? "That email and password don't match. Try again or reset your password."
        : /already registered|already exists/i.test(e?.message || "") ? "There's already an account with that email. Log in instead."
        : /rate limit|too many/i.test(e?.message || "") ? "Lots of sign-ups right now. Wait a few minutes and try again."
        : /email not confirmed/i.test(e?.message || "") ? "Confirm your email first. Check your inbox for the link."
        : /password/i.test(e?.message || "") ? (e.message || "Choose a stronger password.")
        : "Something went wrong. Check your connection and try again.";
      try {
        if (kind === "auth-signin") { const r = await sb.auth.signInWithPassword({ email: UI.authEmail, password: v.password }); if (r.error) return fail(friendly(r.error)); }
        else if (kind === "auth-signup") {
          const r = await sb.auth.signUp({ email: UI.authEmail, password: v.password, options: { emailRedirectTo: APP_URL() + (UI.onboard ? "#" + UI.onboard : "") } });
          if (r.error) return fail(friendly(r.error));
          if (!r.data.session) { UI.auth = "check"; UI.authMsg = `We sent a link to ${UI.authEmail}. Open it to confirm your email, then you're in.`; }
        }
        else if (kind === "auth-forgot") {
          const r = await sb.auth.resetPasswordForEmail(UI.authEmail, { redirectTo: APP_URL() });
          if (r.error) return fail(friendly(r.error));
          UI.auth = "check"; UI.authMsg = `If there's an account for ${UI.authEmail}, a reset link is on its way.`;
        }
        else if (kind === "auth-reset") {
          const r = await sb.auth.updateUser({ password: v.password });
          if (r.error) return fail(friendly(r.error));
          toast("Password saved"); UI.auth = "signin"; setBusy("au-go", null); await afterLogin(); return;
        }
        setBusy("au-go", null);
      } catch (x) { fail(friendly(x)); }
      break; }
    case "create-tribe": {
      const name = String(v.tribe || "").trim(), you = String(v.you || "").trim();
      if (!name || !you) { setErr("tb-err", "Add your family name and your first name."); return; }
      if (!gateTribes()) return;
      setErr("tb-err", ""); setBusy("tb-go", "Creating…");
      try {
        const r = await sb.rpc("create_tribe", { p_name: name, p_you: you });
        if (r.error) throw r.error;
        const code = r.data.code;
        store.set("ht-me-" + code, r.data.member_id); rememberTribe(code, name);
        try { const src = JSON.parse(store.get("ht-src") || "null"); sb.rpc("set_signup_source", { p_code: code, p_src: (src && src.src) || "direct", p_campaign: (src && src.campaign) || null }).then(() => { }, () => { }); } catch (x) { }
        track("activated", { via: "created" }); track("trial_started", { source: "new_family" }); track("onboarding_completed", { via: "created" });
        setBusy("tb-go", null); UI.onboard = null; UI.view = "family"; clearHash(); connect(code);
        toast("Your tribe is ready. Invite code " + code);
      } catch (x) { setBusy("tb-go", null); setErr("tb-err", "Couldn't create the tribe. Check your connection and try again."); }
      break; }
    case "join-tribe": {
      const code = String(v.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length < 4) { setErr("jn-err", "Type the code from your family, like K7Q2PX."); return; }
      if (!knownTribes().some(t => t.code === code) && !gateTribes()) return;
      setErr("jn-err", ""); setBusy("jn-go", "Looking…");
      try {
        const r = await sb.rpc("join_tribe", { p_code: code });
        if (r.error) throw r.error;
        if (!r.data) { setBusy("jn-go", null); setErr("jn-err", "We couldn't find a tribe with that code. Check the letters and try again."); return; }
        const mine = await loadMemberships(); UI.onboard = null; clearHash(); setBusy("jn-go", null);
        track("activated", { via: "joined" }); track("onboarding_completed", { via: "joined", approved: !!(mine && mine.some(t => t.code === code)) });
        if (mine && mine.some(t => t.code === code)) { UI.view = "today"; UI.askWho = !store.get("ht-me-" + code); connect(code); }
        else { G.TRIBE = null; S.status = "pending"; render(); }
      } catch (x) { setBusy("jn-go", null); setErr("jn-err", "Couldn't check that code. Check your connection and try again."); }
      break; }
    case "tribe-name": { const n = String(v.name || "").trim(); if (!n) return; try { await G.db.doc("tribes/" + TRIBE).update({ name: n }); } catch (x) { writeErr(x); } closeSheet(); break; }
    case "item": { const text = (v.text || "").trim(); if (!text) return; f.reset(); const tmp = { id: "tmp" + uid(), text, list: UI.list, section: sectionFor(text), by, checked: false, at: Date.now() }; S.items.push(tmp); render(); const { id, ...rest } = tmp; W.add("items", rest); break; }
    case "event": {
      const allDay = !!f.querySelector('[name="allDay"]')?.checked;
      const start = allDay ? 0 : fromHHMM(v.start || "16:00"), end = allDay ? 1439 : Math.max(fromHHMM(v.end || "17:00"), start + 15);
      const repeat = REPEATS.some(([k]) => k && k === v.repeat) ? v.repeat : null;
      const endDate = allDay && v.endDate && v.endDate > v.date ? v.endDate : null;
      const data = { title: v.title.trim(), member: v.member, date: v.date, start, end: Math.min(end, 1439), allDay, endDate, driver: v.driver || null, repeat, until: repeat && v.until ? v.until : null, place: (v.place || "").trim(), note: (v.note || "").trim() };
      if (f.dataset.id) { const old = S.events.find(x => x.id === f.dataset.id); W.set("events/" + f.dataset.id, { ...(old || {}), ...data, id: undefined }); toast("Saved"); }
      else { W.add("events", { ...data, by }); toast("Added to the calendar"); track("key_action", { action: "event_added" }); }
      UI.calDay = v.date; closeSheet(); break; }
    case "chore": { const days = [...f.querySelectorAll("[data-day-toggle].on")].map(x => +x.dataset.dayToggle); if (!days.length) { toast("Pick at least one day"); return; }
      if (f.dataset.id) W.upd("chores/" + f.dataset.id, { title: v.title.trim(), member: v.member, days }); else W.add("chores", { title: v.title.trim(), member: v.member, days, done: {} });
      UI.choreMember = v.member; closeSheet(); render(); break; }
    case "reward": W.upd("members/" + UI.choreMember, { reward: v.reward.trim(), goal: Math.max(1, Math.min(99, +v.goal || 20)) }); closeSheet(); break;
    case "list": { const n = v.name.trim(); if (n) { UI.list = n; closeSheet(); render(); toast(`“${n}” is ready. Add the first item.`); } break; }
    case "meal": {
      const k = f.dataset.day, dish = (v.dish || "").trim(), ing = String(v.ingredients ?? (S.meals[k]?.ingredients || "")).trim();
      if (dish || ing) W.set("meals/" + k, { dish, ingredients: ing }); else W.del("meals/" + k);
      if (v.addIng && ing) { const parts = ing.split(/[,\n]+/).map(s => s.trim()).filter(Boolean).slice(0, 30); const have = new Set(S.items.filter(i => !i.checked && (i.list || "Groceries") === "Groceries").map(i => i.text.toLowerCase()));
        const add = parts.filter(p => !have.has(p.toLowerCase())); for (const p of add) await W.add("items", { text: p, list: "Groceries", section: sectionFor(p), by, checked: false, at: Date.now() }); toast(add.length ? `Added ${add.length} to Groceries` : "Already on the list"); }
      closeSheet(); break; }
    case "note": { const data = { text: v.text.trim(), tone: TONES.includes(v.tone) ? v.tone : "white" }; if (f.dataset.id) W.upd("notes/" + f.dataset.id, data); else W.add("notes", { ...data, by, at: Date.now() }); closeSheet(); break; }
    case "poll": { const labels = v.o.split("\n").map(s => s.trim()).filter(Boolean).slice(0, 6); if (labels.length < 2) { toast("Add at least two choices"); return; }
      const same = S.poll && labels.join("|") === S.poll.options.map(o => o.label).join("|");
      W.set("poll/current", { question: v.q.trim(), options: same ? S.poll.options : labels.map(label => ({ label, votes: [] })) }); closeSheet(); break; }
    case "status": W.upd("members/" + f.dataset.id, { status: (v.status || "").trim() }); closeSheet(); break;
    case "lunch": { const days = {}; [0, 1, 2, 3, 4].forEach(i => { const t = (v["d" + i] || "").trim(); if (t) days[i] = t; }); W.set("school/lunch-" + f.dataset.week, { kind: "lunch", week: f.dataset.week, days }); closeSheet(); break; }
    case "sitter-info": W.set("info/sitter", { address: (v.address || "").trim(), wifi: (v.wifi || "").trim(), rules: (v.rules || "").trim(), notes: (v.notes || "").trim() }); closeSheet(); toast("Saved"); break;
    case "member": { const data = { name: v.name.trim(), style: v.style, color: okColor(v.color), skin: okHex(v.skin, SKINS[1]), hair: okHex(v.hair, HAIRS[1]) };
      if (f.dataset.id) W.upd("members/" + f.dataset.id, data);
      else { const ref = G.db.collection(P("members")).doc(); try { await ref.set({ ...data, order: S.members.length, status: "home" }); if (!mem(store.get(meKey())) && data.style !== "kid" && data.style !== "baby") setMe(TRIBE, ref.id); } catch (err) { writeErr(err); } }
      closeSheet(); toast(f.dataset.id ? "Saved" : "Welcome, " + data.name); break; }
    case "pack": { const t = (v.text || "").trim(); if (!t) return; f.reset(); tripWrite(UI.trip, "packing", arr => arr.concat([{ id: uid(), text: t.slice(0, 60), packed: false }])); break; }
    case "plan": { const t = (v.text || "").trim(); if (!t) return; tripWrite(UI.trip, "plan", arr => arr.concat([{ id: uid(), day: v.day || "", text: t.slice(0, 80) }])); break; }
    case "ent": {
      const E = ENT[f.dataset.kind], id = f.dataset.id; if (!E) return;
      const err = t => setErr("ent-err", t);
      const rec = id ? (S[E.col].find(x => x.id === id) || {}) : {};
      let data = { ...(E.fixed || {}) };
      for (const fl of E.fields) {
        if (fl.type === "file") continue;
        let val = v[fl.name];
        if (fl.type === "checkbox") val = !!f.querySelector(`[name="${fl.name}"]`)?.checked;
        else if (fl.type === "number") val = (val === "" || val == null) ? null : Number(val);
        else val = String(val ?? "").trim();
        if (fl.required && (val === "" || val == null)) { err(`Add ${fl.label.toLowerCase().replace(/\s*\(.*\)/, "")}.`); return; }
        data[fl.name] = val;
      }
      if (f.dataset.kind === "bill") data.dueDay = Math.min(31, Math.max(1, Math.round(data.dueDay || 1)));
      if (f.dataset.kind === "upkeep") data.every = Math.min(60, Math.max(1, Math.round(data.every || 3)));
      if (E.toData) { data = E.toData(data, rec); if (data && data.error) { err(data.error); return; } }
      if (f.dataset.kind === "countdown" && data.yearly && !rec.yearly && limited()) { closeSheet(); upsell("Yearly repeats for birthdays and holidays are a Premium extra. You can still add the date as a one-time countdown."); return; }
      if (f.dataset.kind === "routine" && limited()) {
        if (!id && S.routines.filter(r => r.member === data.member).length >= 2) { closeSheet(); upsell("Free tribes get two routines per person. Premium makes it unlimited."); return; }
        if ((data.steps || []).length > 8) { err("Free routines have up to 8 steps. Premium allows 20."); return; }
      }
      const fileEl = f.querySelector('input[type="file"]');
      if (fileEl && fileEl.files && fileEl.files[0] && limited()) { closeSheet(); upsell("A photo or PDF of each document is a Premium extra. Your document details are saved without it on Free."); if (!id) await W.add(E.col, { ...data, by, at: Date.now() }); else await W.upd(E.col + "/" + id, data); return; }
      if (fileEl && fileEl.files && fileEl.files[0]) {
        err("Uploading…");
        try { const r = await uploadFile(fileEl.files[0]); data.fileId = r.id; data.fileType = r.contentType || fileEl.files[0].type; data.fileName = fileEl.files[0].name.slice(0, 80); }
        catch (x) { err("Couldn't upload that file. Try a photo or PDF under 20 MB."); return; }
      }
      const ok = id ? await W.upd(E.col + "/" + id, data) : await W.add(E.col, { ...data, by, at: Date.now() });
      if (ok) { closeSheet(); toast(id ? "Saved" : "Added"); }
      break; }
  }
}
