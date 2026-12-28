"use client";
// Hey Tribe admin console: sign-in, then the operator sections for running the app.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Mark } from "../tribe/ui.jsx";
import {
  ALL_VIEWS, HASH_ALIAS, INTERVAL_LABEL, KEY_LABEL, NAV, PRICE_MONTH, ROLE_LABEL, SOURCE_LABEL, STATUS_LABEL,
  TEMPLATE_LABEL, adminFetch, ago, auditActionLabel, downloadCsv, emailKindLabel, fmtD, fmtDT,
  isTestEmail, money, needsCount, pageTitle, parseSpend, planOf, pushKindLabel, resolveView, targetLabel
} from "./lib.js";
import { Badge, BarChart, Confirm, Empty, Ico, Kpi, Loading, PageHead, Screen, Scrim, Waiting } from "./ui.jsx";

export { parseSpend };

let sb = null;
async function rpc(name, args) { const r = await sb.rpc(name, args || {}); if (r.error) throw r.error; return r.data; }

const Ctx = createContext(null);
const useA = () => useContext(Ctx);

function useLoad(fn, deps) {
  const [st, setSt] = useState({ d: null, err: null });
  const A = useA();
  useEffect(() => {
    let live = true;
    setSt({ d: null, err: null });
    fn().then(d => live && setSt({ d, err: null }), err => live && setSt({ d: null, err }));
    return () => { live = false; };
  }, [...deps, A.tick]);
  return st;
}
const useSearch = (initial = "") => {
  const [q, setQ] = useState(initial), [dq, setDq] = useState(initial), t = useRef(0);
  const on = v => { setQ(v); clearTimeout(t.current); t.current = setTimeout(() => setDq(v), 250); };
  return [q, dq, on];
};

const AMark = ({ w }) => <Mark w={w} body="#5E8C7A" heart="#173029" />;
const canEdit = me => me?.role && me.role !== "readonly";
const canBill = me => me?.role === "owner" || me?.role === "admin";

function LoginView({ mode0, msg0 }) {
  const [mode, setMode] = useState(mode0 || "in"), [msg, setMsg] = useState(msg0 || ""), [err, setErr] = useState("");
  const em = useRef(null), pw = useRef(null);
  const sw = m => { setMode(m); setMsg(""); setErr(""); };
  const submit = async e => {
    e.preventDefault();
    let email = em.current.value.trim();
    if (mode === "in" && email.toLowerCase() === "admin") email = "admin@kopimore.com";
    const p = pw.current?.value; setErr("");
    try {
      if (mode === "up") {
        const r = await sb.auth.signUp({ email, password: p, options: { emailRedirectTo: location.origin + "/" } });
        if (r.error) throw r.error;
        if (!r.data.session) { setMode("in"); setMsg("Check your email for a confirmation link, then sign in."); }
      } else if (mode === "reset") {
        const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/" });
        if (r.error) throw r.error;
        setMode("in"); setMsg("If that email has a login, a reset link is on its way.");
      } else {
        const r = await sb.auth.signInWithPassword({ email, password: p });
        if (r.error) throw r.error;
      }
    } catch (x) {
      setErr(/invalid login/i.test(x.message || "") ? "That email and password don't match." : /not confirmed/i.test(x.message || "") ? "Confirm your email first, then sign in." : (x.message || "Something went wrong."));
    }
  };
  const link = (m, t) => <button type="button" data-m={m} style={{ color: "var(--sage-ink)", fontWeight: 600 }} onClick={() => sw(m)}>{t}</button>;
  return (
    <div className="login"><form className="box card" id="lf" style={{ padding: 28 }} onSubmit={submit} key={mode}>
      <div className="row" style={{ gap: 8, fontSize: 19 }}><AMark w={26} /><span className="ht-word">Hey Tribe</span><span className="pill" style={{ marginLeft: "auto" }}>Admin</span></div>
      <h1>{mode === "up" ? "Create your admin login" : mode === "reset" ? "Reset your password" : "Sign in"}</h1>
      {msg ? <p className="sub" style={{ margin: 0 }}>{msg}</p> : null}
      <div className="field"><label htmlFor="em">{mode === "in" ? "Username or email" : "Email"}</label><input id="em" ref={em} type={mode === "in" ? "text" : "email"} autoComplete="username" autoCapitalize="none" spellCheck="false" required /></div>
      {mode !== "reset" ? <div className="field"><label htmlFor="pw">Password</label><input id="pw" ref={pw} type="password" minLength={8} autoComplete={mode === "up" ? "new-password" : "current-password"} required /></div> : null}
      <button className="btn" style={{ justifyContent: "center" }}>{mode === "up" ? "Create login" : mode === "reset" ? "Send reset link" : "Sign in"}</button>
      <p className="err" id="le">{err}</p>
      <div className="between" style={{ fontSize: 13.5 }}>
        {mode === "in" ? <>{link("reset", "Forgot password?")}{link("up", "First time? Create your login")}</> : link("in", "Back to sign in")}
      </div>
      <p className="sub" style={{ fontSize: 12.5, margin: 0 }}>Only approved admin emails can open this site.</p>
    </form></div>
  );
}
function NewPasswordView({ done }) {
  const [err, setErr] = useState(""), pw = useRef(null), A = useA();
  return <div className="login"><form className="box card" id="np" style={{ padding: 28 }} onSubmit={async e => { e.preventDefault(); const r = await sb.auth.updateUser({ password: pw.current.value }); if (r.error) setErr(r.error.message); else { A.toast("Password saved"); done(); } }}><h1>Choose a new password</h1>
    <div className="field"><label htmlFor="pw">New password</label><input id="pw" ref={pw} type="password" minLength={8} autoComplete="new-password" required /></div>
    <button className="btn" style={{ justifyContent: "center" }}>Save</button><p className="err" id="le">{err}</p></form></div>;
}
const DeniedView = ({ email }) => <div className="login"><div className="box card" style={{ padding: 28 }}><h1>No admin access</h1>
  <p className="sub">{email} isn't on the admin list. Sign in with an approved admin email.</p>
  <button className="btn ghost" id="so" style={{ alignSelf: "flex-start" }} onClick={() => sb.auth.signOut()}>Sign out</button></div></div>;

function Overview() {
  const A = useA();
  const st = useLoad(async () => {
    const [s, daily, tribes, jobs, health] = await Promise.all([
      rpc("admin_stats"), rpc("admin_daily", { p_days: 30 }), rpc("admin_tribes", { p_q: "", p_limit: 50, p_offset: 0 }),
      rpc("admin_jobs").catch(() => null), adminFetch(sb, "/api/admin/status").catch(() => null)
    ]);
    A.setStats(s);
    return { s, daily, tribes, jobs, health };
  }, []);
  return <Screen st={st} retry={A.reload}>{({ s, daily, tribes, jobs, health }) => {
    const soon = (tribes || []).filter(t => t.status === "trialing" && t.trial_ends_at && new Date(t.trial_ends_at) > new Date() && new Date(t.trial_ends_at) - new Date() < 3 * 864e5);
    const needs = [];
    if (s.tickets_open) needs.push({ t: s.tickets_open + " support request" + (s.tickets_open === 1 ? " needs a reply" : "s need a reply"), go: "support" });
    if (s.errors_24h) needs.push({ t: s.errors_24h + " error report" + (s.errors_24h === 1 ? "" : "s") + " in the last 24 hours", go: "health" });
    if (s.past_due) needs.push({ t: s.past_due + " famil" + (s.past_due === 1 ? "y is" : "ies are") + " past due", go: "billing" });
    return <>
      <PageHead title="Overview" purpose="What needs you today, and how Hey Tribe is doing." action={<button className="btn ghost sm" id="rf" onClick={A.reload}>Refresh</button>} />
      <div className="grid two overview-lead">
        <div className="card"><div className="between"><h2>Needs you</h2><span className="tab">{needsCount(s)}</span></div>
          {needs.length ? needs.map((n, i) => <button key={i} className="need-row" onClick={() => A.go(n.go)}><b>{n.t}</b><span className="go">Open</span></button>) : <div className="empty">Nothing waiting. Nice.</div>}
        </div>
        <div className="card"><h2>Health</h2>
          <dl className="dl" style={{ marginTop: 10 }}>
            <dt>Database</dt><dd>{health?.health?.database ? "Answering" : "Check System health"}</dd>
            <dt>Reminders</dt><dd>{jobs?.runs?.find(r => r.job === "reminders")?.last_finished_at ? ago(jobs.runs.find(r => r.job === "reminders").last_finished_at) : (jobs?.push_last ? "Last push " + ago(jobs.push_last) : "No run recorded yet")}</dd>
            <dt>Daily metrics</dt><dd>{jobs?.metrics_last ? ago(jobs.metrics_last) : "Not computed yet"}</dd>
            <dt>Stripe</dt><dd>{health?.billing?.enabled ? (health.billing.mode === "live" ? "Live" : "Test mode") : "Not connected"}</dd>
          </dl>
        </div>
      </div>
      <div className="grid kpis overview" style={{ marginTop: 14 }}>
        <Kpi l="Support" v={s.tickets_open ?? 0} d={s.tickets_open ? "need a reply" : "all caught up"} />
        <Kpi l="Visitors" v={s.visitors_7d ?? 0} d="website and app, 7 days" />
        <Kpi l="Sign-ups" v={s.users_total} d={`${s.users_7d} this week, ${s.users_today} today`} />
        <Kpi l="Families" v={s.tribes_total} d={`${s.tribes_7d} new this week`} />
        <Kpi l="Active families" v={s.tribes_active} d="changed something in 7 days" />
        <Kpi l="On trial" v={s.trialing} d={`${s.trial_expired} trials ended`} />
        <Kpi l="Paying" v={s.active} d={`${s.comped} comped, ${s.past_due} past due`} />
        <Kpi l="MRR" v={money((s.active || 0) * PRICE_MONTH)} d="monthly estimate from paying families" />
      </div>
      <div className="card" style={{ marginTop: 14 }}><div className="between"><h2>Sign-ups, last 30 days</h2><span className="sub tab" style={{ margin: 0 }}>{(daily || []).reduce((a, d) => a + Number(d.signups), 0)} total</span></div>
        <BarChart id="ch" rows={daily || []} o={{ key: "signups", aria: "Daily sign-ups for the last 30 days", yLabel: "Sign-ups" }} /></div>
      <div className="grid two">
        <div className="card"><h2>Newest families</h2><div className="list" style={{ marginTop: 6 }}>{(tribes || []).length ? tribes.slice(0, 6).map(t => <button key={t.code} className="li" style={{ width: "100%", textAlign: "left" }} onClick={() => A.overlay({ kind: "family", t })}><div className="t"><b>{t.name}</b><small>{t.owner_email || ""} · {t.people} people · {ago(t.created_at)}</small></div><Badge s={planOf(t)} /></button>) : <div className="empty">No families yet.</div>}</div></div>
        <div className="card"><h2>Trials ending in 3 days</h2><div className="list" style={{ marginTop: 6 }}>{soon.length ? soon.map(t => <div key={t.code} className="li"><div className="t"><b>{t.name}</b><small>ends {fmtD(t.trial_ends_at)}</small></div>{canBill(A.me) ? <button className="btn ghost sm" onClick={() => A.confirm({ title: "Extend trial", body: "Give " + t.name + " 7 more trial days.", reason: true, onConfirm: async ({ reason }) => { await rpc("admin_set_subscription", { p_code: t.code, p_status: "trialing", p_trial_days: 7, p_note: reason }); A.toast("Trial extended 7 days"); A.reload(); } })}>+7 days</button> : null}</div>) : <div className="empty">None right now.</div>}</div></div>
      </div>
    </>;
  }}</Screen>;
}

function Families() {
  const A = useA(), [q, dq, setQ] = useSearch(), [page, setPage] = useState(0), [size, setSize] = useState(25);
  const st = useLoad(() => rpc("admin_tribes", { p_q: dq.trim(), p_limit: size, p_offset: page * size }), [dq, page, size]);
  return <>
    <PageHead title="Families" purpose="Every tribe, with people, activity and plan. Family content stays private: you see counts, not what they wrote." action={<input className="search" id="q" placeholder="Search by name or code" value={q} onChange={e => { setPage(0); setQ(e.target.value); }} />} />
    <Screen st={st} retry={A.reload}>{rows => rows.length ? <>
      <div className="tblwrap"><table className="tbl"><thead><tr><th>Family</th><th>Owner</th><th className="num">People</th><th className="num">Logins</th><th className="num">Items</th><th>Last active</th><th>Plan</th><th>Started</th></tr></thead>
        <tbody>{rows.map(t => <tr key={t.code} className="click" data-code={t.code} onClick={() => A.overlay({ kind: "family", t })}><td><b>{t.name}</b><br /><span className="pill tab">{t.code}</span></td><td>{t.owner_email || "No owner email"}</td><td className="num tab">{t.people}</td><td className="num tab">{t.logins}</td><td className="num tab">{t.items}</td><td>{ago(t.last_active)}</td><td><Badge s={planOf(t)} /></td><td>{fmtD(t.created_at)}</td></tr>)}</tbody></table></div>
      <div className="pager"><span className="sub">{rows[0].total} families</span><select className="plain" style={{ width: 90 }} value={size} onChange={e => { setSize(+e.target.value); setPage(0); }}><option>25</option><option>50</option><option>100</option></select>
        <button className="btn ghost sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button>
        <button className="btn ghost sm" disabled={(page + 1) * size >= rows[0].total} onClick={() => setPage(p => p + 1)}>Next</button></div>
    </> : <Empty>{q.trim() ? "No families match that search." : "No families yet. They will show up here as people start tribes."}</Empty>}</Screen>
  </>;
}

const LBL = { members: "People", events: "Plans", chores: "Chores", items: "List items", meals: "Dinners", notes: "Notes", routines: "Routines", meds: "Medicines", health: "Health records", contacts: "Contacts", school: "School items", home: "Bills and upkeep", docs: "Documents", trips: "Trips", countdowns: "Countdowns", baby: "Baby log days", poll: "Polls", info: "Sitter info" };
function FamilyDrawer({ t, close }) {
  const A = useA(), [d, setD] = useState(null), [notes, setNotes] = useState([]), note = useRef(null);
  useEffect(() => {
    Promise.all([rpc("admin_tribe_detail", { p_code: t.code }), rpc("admin_family_notes", { p_code: t.code }).catch(() => [])])
      .then(([detail, n]) => { setD(detail); setNotes(n || []); }, e => { A.toast(e.message); close(); });
  }, [t.code]);
  if (!d) return <Scrim close={close} label="Family"><div className="drawer"><p>Loading family</p></div></Scrim>;
  const setPlan = (s, days) => A.confirm({
    title: "Change plan", body: "Update the plan for " + t.name + ".", reason: true,
    onConfirm: async ({ reason }) => { await rpc("admin_set_subscription", { p_code: t.code, p_status: s, p_trial_days: days ? 7 : null, p_note: reason }); A.toast("Plan updated"); close(); A.reload(); }
  });
  return <Scrim close={close} label={t.name}><div className="drawer">
    <div className="between"><div><h1>{t.name}</h1><p className="sub">Code {t.code} · started {fmtD(t.created_at)}</p></div><button className="btn ghost sm" data-x="">Close</button></div>
    <dl className="dl"><dt>Owner</dt><dd>{t.owner_email || "No owner email"}</dd><dt>Plan</dt><dd><Badge s={planOf(t)} /></dd><dt>Trial ends</dt><dd>{fmtD(t.trial_ends_at)}</dd><dt>Last active</dt><dd>{ago(t.last_active)}</dd></dl>
    <div className="drawer-section"><h2>What they use</h2><p className="sub">Counts only. Family writing stays private.</p>{Object.entries(d.counts || {}).length ? <div className="counts">{Object.entries(d.counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k}><b className="tab">{v}</b><small>{LBL[k] || k}</small></div>)}</div> : <p className="sub">Nothing yet.</p>}</div>
    <div className="drawer-section"><h2>Logins</h2><div className="list">{(d.logins || []).length ? d.logins.map((l, i) => <div key={i} className="li"><div className="t"><b>{l.email}</b><small>{l.status === "pending" ? "asked to join" : "joined"} {fmtD(l.joined)}</small></div></div>) : <div className="sub">No logins</div>}</div></div>
    <div className="drawer-section"><h2>Join requests</h2><div className="list">{(d.pending || []).length ? d.pending.map((l, i) => <div key={i} className="li"><div className="t"><b>{l.email}</b><small>asked {fmtD(l.asked)}</small></div></div>) : <div className="sub">No one is waiting to join.</div>}</div></div>
    {canBill(A.me) ? <div className="drawer-section"><h2>Plan</h2><p className="sub">Change a family's plan by hand. Paying status from Stripe updates on its own.</p>
      <div className="row" style={{ flexWrap: "wrap" }}>
        <button className="btn sm" onClick={() => setPlan("trialing", true)}>Extend trial 7 days</button>
        <button className="btn ghost sm" onClick={() => setPlan("comped")}>Comp Premium</button>
        <button className="btn ghost sm" onClick={() => setPlan("active")}>Mark paying</button>
        <button className="btn ghost sm" onClick={() => setPlan("free")}>Move to Free</button>
        <button className="btn danger sm" onClick={() => setPlan("canceled")}>Canceled</button>
      </div></div> : null}
    <div className="drawer-section"><h2>Notes</h2><div className="list">{notes.length ? notes.map(n => <div key={n.id} className="li"><div className="t"><b>{n.body}</b><small>{n.admin_email} · {fmtDT(n.created_at)}</small></div></div>) : <div className="sub">No notes yet.</div>}</div>
      {canEdit(A.me) ? <form className="note-form" onSubmit={async e => { e.preventDefault(); await rpc("admin_note_save", { p_target_type: "family", p_target_id: t.code, p_body: note.current.value }); note.current.value = ""; setNotes(await rpc("admin_family_notes", { p_code: t.code })); A.toast("Note saved"); }}><input className="search" ref={note} placeholder="Add a team note" required /><button className="btn sm">Save</button></form> : null}</div>
  </div></Scrim>;
}

function People() {
  const A = useA(), [q, dq, setQ] = useSearch(), [page, setPage] = useState(0), [size, setSize] = useState(25), [tests, setTests] = useState(false);
  const st = useLoad(() => rpc("admin_users", { p_q: dq.trim(), p_limit: size, p_offset: page * size }), [dq, page, size]);
  return <>
    <PageHead title="People" purpose="Everyone who has made a Hey Tribe login." action={<div className="head-actions"><label className="row" style={{ fontSize: 13, whiteSpace: "nowrap" }}><input type="checkbox" checked={tests} onChange={e => setTests(e.target.checked)} /> Include test accounts</label><input className="search" id="q" placeholder="Search by email" value={q} onChange={e => { setPage(0); setQ(e.target.value); }} /></div>} />
    <Screen st={st} retry={A.reload}>{users => {
      const rows = (users || []).filter(u => tests || !isTestEmail(u.email));
      return rows.length ? <>
        <div className="tblwrap"><table className="tbl"><thead><tr><th>Email</th><th>Families</th><th>Signed up</th><th>Last sign-in</th><th>Email</th></tr></thead>
          <tbody>{rows.map(u => <tr key={u.id} className="click" onClick={() => A.overlay({ kind: "person", id: u.id, email: u.email })}><td>{u.email}</td><td>{(u.tribes || []).length ? u.tribes.map((t, j) => <span key={j} className="pill">{t.name}</span>) : <span className="sub">none yet</span>}</td><td>{fmtD(u.created_at)}</td><td>{ago(u.last_sign_in_at)}</td><td>{u.confirmed ? <Badge s="active">Confirmed</Badge> : <Badge s="past_due">Unconfirmed</Badge>}</td></tr>)}</tbody></table></div>
        <div className="pager"><span className="sub">{users[0].total} people</span><select className="plain" style={{ width: 90 }} value={size} onChange={e => { setSize(+e.target.value); setPage(0); }}><option>25</option><option>50</option><option>100</option></select>
          <button className="btn ghost sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button>
          <button className="btn ghost sm" disabled={(page + 1) * size >= users[0].total} onClick={() => setPage(p => p + 1)}>Next</button></div>
      </> : <Empty>{q.trim() ? "No people match that search." : "No sign-ups yet."}</Empty>;
    }}</Screen>
  </>;
}

function PersonDrawer({ id, close }) {
  const A = useA(), [d, setD] = useState(null), note = useRef(null);
  const load = () => rpc("admin_user_detail", { p_id: id }).then(setD, e => { A.toast(e.message); close(); });
  useEffect(() => { load(); }, [id]);
  if (!d) return <Scrim close={close} label="Person"><div className="drawer"><p>Loading person</p></div></Scrim>;
  const act = (action, title, body, extra = {}) => A.confirm({
    title, body, reason: true, requireText: extra.requireText, danger: extra.danger,
    onConfirm: async ({ reason, typed }) => {
      try {
        const r = await adminFetch(sb, "/api/admin/users", { method: "POST", body: JSON.stringify({ action, user_id: id, reason, confirm: typed }) });
        A.toast(r.message || "Saved"); load();
      } catch (e) { A.toast(e.message); }
    }
  });
  return <Scrim close={close} label={d.email}><div className="drawer">
    <div className="between"><div><h1>{d.email}</h1><p className="sub">Hey Tribe login</p></div><button className="btn ghost sm" data-x="">Close</button></div>
    <div className="row">{d.blocked ? <Badge s="canceled">Blocked</Badge> : <Badge s="active">Can sign in</Badge>}{d.confirmed ? <Badge s="active">Confirmed</Badge> : <Badge s="past_due">Unconfirmed</Badge>}</div>
    <dl className="dl"><dt>Signed up</dt><dd>{fmtDT(d.created_at)}</dd><dt>Last sign-in</dt><dd>{fmtDT(d.last_sign_in_at)}</dd></dl>
    <div className="drawer-section"><h2>Families</h2><div className="list">{(d.families || []).length ? d.families.map(f => <button key={f.code} className="li" style={{ width: "100%", textAlign: "left" }} onClick={async () => { const rows = await rpc("admin_tribes", { p_q: f.code, p_limit: 5, p_offset: 0 }); const t = rows.find(r => r.code === f.code); if (t) A.overlay({ kind: "family", t }); }}><div className="t"><b>{f.name}</b><small>{({ parent: "Parent", family: "Family member" }[f.role] || f.role)} · {f.removed_at ? "Removed" : ({ active: "Active", pending: "Waiting to join" }[f.status] || f.status)}</small></div></button>) : <div className="sub">No families</div>}</div></div>
    <div className="drawer-section"><h2>Support</h2><div className="list">{(d.tickets || []).length ? d.tickets.map(t => <button key={t.id} className="li" style={{ width: "100%", textAlign: "left" }} onClick={() => A.overlay({ kind: "ticket", id: t.id })}><div className="t"><b>#{t.number} {t.subject}</b></div><Badge s={t.status} /></button>) : <div className="sub">No tickets</div>}</div></div>
    <div className="drawer-section"><h2>Notes</h2><div className="list">{(d.notes || []).length ? d.notes.map(n => <div key={n.id} className="li"><div className="t"><b>{n.body}</b><small>{n.admin_email} · {fmtDT(n.created_at)}</small></div></div>) : <div className="sub">No notes yet.</div>}</div>
      {canEdit(A.me) ? <form className="note-form" onSubmit={async e => { e.preventDefault(); await rpc("admin_note_save", { p_target_type: "person", p_target_id: id, p_body: note.current.value }); note.current.value = ""; load(); }}><input className="search" ref={note} placeholder="Add a team note" required /><button className="btn sm">Save</button></form> : null}</div>
    {canEdit(A.me) ? <div className="drawer-section"><h2>Account actions</h2><div className="row" style={{ flexWrap: "wrap" }}>
      <button className="btn ghost sm" onClick={() => act("reset_password", "Send reset email", "Send a password reset email to " + d.email + ".")}>Send reset email</button>
      {!d.confirmed ? <button className="btn ghost sm" onClick={() => act("confirm_email", "Confirm email", "Mark " + d.email + " as confirmed.")}>Confirm email</button> : null}
      {canBill(A.me) && !d.is_admin && d.email !== A.me?.email ? (d.blocked ? <button className="btn ghost sm" onClick={() => act("unblock", "Unblock sign in", "Allow " + d.email + " to sign in again.")}>Unblock sign in</button>
        : <button className="btn danger sm" onClick={() => act("block", "Block sign in", "Stop " + d.email + " from signing in.", { danger: true })}>Block sign in</button>) : null}
    </div></div> : null}
    {canBill(A.me) && !d.is_admin && d.email !== A.me?.email ? <div className="danger-zone"><h2>Danger zone</h2><p className="sub">Starts the 30 day deletion hold and blocks sign in. The request appears under Support.</p>
      <button className="btn danger sm" style={{ marginTop: 8 }} onClick={() => act("request_deletion", "Start account deletion", "This blocks sign in for " + d.email + ". Type the email to confirm.", { danger: true, requireText: d.email })}>Start deletion</button></div> : null}
  </div></Scrim>;
}

function Billing() {
  const A = useA();
  const st = useLoad(async () => {
    const [s, rows, status, stripe] = await Promise.all([
      rpc("admin_stats"), rpc("admin_billing_rows").catch(() => rpc("admin_tribes", { p_q: "", p_limit: 200, p_offset: 0 })),
      adminFetch(sb, "/api/admin/status").catch(() => null),
      adminFetch(sb, "/api/admin/billing").catch(() => null)
    ]);
    return { s, rows: Array.isArray(rows) ? rows : [], status, stripe };
  }, []);
  return <Screen st={st} retry={A.reload}>{({ s, rows, status, stripe }) => <>
    <PageHead title="Billing & revenue" purpose={"Premium is " + money(PRICE_MONTH) + " a month or $39.99 a year per family after a 14 day trial."} />
    {status?.billing?.enabled ? <div className="banner ok"><div><b>Stripe is connected{status.billing.mode === "test" ? " in test mode" : ""}.</b> Families can upgrade from the app. Payments update here on their own.</div></div>
      : <Waiting what="Stripe keys" who="Vercel heytribe project">Checkout stays off until the keys are set. New families still get a trial.</Waiting>}
    <div className="grid kpis">
      <Kpi l="MRR" v={money((s.active || 0) * PRICE_MONTH)} d="from paying families" />
      <Kpi l="Paying" v={s.active} d={`${s.past_due} past due`} />
      <Kpi l="On trial" v={s.trialing} d={`${s.trial_expired} trials ended`} />
      <Kpi l="Comped" v={s.comped} d="free Premium" />
      <Kpi l="Canceled" v={s.canceled} d="" />
    </div>
    {stripe?.prices?.length ? <div className="card" style={{ marginTop: 14 }}><h2>Plans and prices</h2><div className="tblwrap" style={{ marginTop: 8 }}><table className="tbl"><thead><tr><th>Price</th><th>Interval</th><th className="num">Amount</th></tr></thead><tbody>{stripe.prices.map(p => <tr key={p.id}><td>{p.nickname || "Premium"}</td><td>{INTERVAL_LABEL[p.interval] || "One time"}</td><td className="num tab">{money((p.unit_amount || 0) / 100)}</td></tr>)}</tbody></table></div></div> : null}
    {stripe?.coupons?.length ? <div className="card" style={{ marginTop: 14 }}><h2>Discount codes</h2><div className="list">{stripe.coupons.map(c => <div key={c.id} className="li"><div className="t"><b>{c.name}</b><small>{c.percent_off ? c.percent_off + "% off" : money((c.amount_off || 0) / 100)}</small></div></div>)}</div></div> : null}
    <div style={{ marginTop: 16 }}>{rows.length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>Family</th><th>Plan</th><th>Interval</th><th>Trial ends</th><th>Renews</th><th>Owner</th></tr></thead>
      <tbody>{rows.map(t => <tr key={t.code} className="click" onClick={() => A.overlay({ kind: "billing", t })}><td><b>{t.name}</b></td><td><Badge s={planOf(t)} /></td><td>{INTERVAL_LABEL[t.plan_interval] || "Monthly"}</td><td>{fmtD(t.trial_ends_at)}</td><td>{fmtD(t.current_period_end)}</td><td>{t.owner_email || ""}</td></tr>)}</tbody></table></div> : <Empty>No families yet.</Empty>}</div>
  </>}</Screen>;
}

function BillingDrawer({ t, close }) {
  const A = useA(), [charges, setCharges] = useState(null);
  useEffect(() => {
    adminFetch(sb, "/api/admin/billing?code=" + encodeURIComponent(t.code))
      .then(r => setCharges(r.charges || []), () => setCharges([]));
  }, [t.code]);
  return <Scrim close={close} label={t.name}><div className="drawer">
    <div className="between"><div><h1>{t.name}</h1><p className="sub">{t.code}</p></div><button className="btn ghost sm" data-x="">Close</button></div>
    <dl className="dl"><dt>Plan</dt><dd><Badge s={planOf(t)} /></dd><dt>Billing</dt><dd>{t.stripe_subscription_id ? "Stripe subscription on file" : "No Stripe subscription"}</dd><dt>Interval</dt><dd>{INTERVAL_LABEL[t.plan_interval] || "Monthly"}</dd><dt>Source</dt><dd>{SOURCE_LABEL[t.source] || t.source || "Not recorded"}</dd></dl>
    <button className="btn ghost sm" onClick={async () => { const rows = await rpc("admin_tribes", { p_q: t.code, p_limit: 5, p_offset: 0 }); const ft = rows.find(r => r.code === t.code); if (ft) A.overlay({ kind: "family", t: ft }); }}>Open family</button>
    <div><h2>Recent charges</h2>{charges === null ? <p className="sub">Loading charges</p> : charges.length ? <div className="list">{charges.map(c => <div key={c.id} className="li"><div className="t"><b>{money(c.amount / 100)}</b><small>{c.refunded ? "Refunded" : c.paid ? "Paid" : "Not paid"}</small></div>
      {canBill(A.me) && !c.refunded ? <button className="btn danger sm" onClick={() => A.confirm({ title: "Refund charge", body: "Refund " + money(c.amount / 100) + " to this family. This moves real money.", reason: true, requireText: t.name, danger: true, confirmLabel: "Refund", onConfirm: async ({ reason }) => { try { await adminFetch(sb, "/api/admin/billing", { method: "POST", body: JSON.stringify({ action: "refund", code: t.code, charge_id: c.id, confirm: t.name, reason }) }); A.toast("Refund sent"); close(); } catch (e) { A.toast(e.message); } } })}>Refund</button> : null}</div>)}</div> : <p className="sub">No charges on file.</p>}</div>
    {canBill(A.me) && t.stripe_subscription_id ? <div className="danger-zone"><h2>Cancel subscription</h2><p className="sub">The usual choice keeps Premium until the paid period ends.</p>
      <div className="row" style={{ flexWrap: "wrap" }}>
      <button className="btn danger sm" onClick={() => A.confirm({ title: "Cancel at period end", body: "Premium for " + t.name + " stays on until the current period ends.", reason: true, requireText: t.name, danger: true, onConfirm: async ({ reason, typed }) => { try { await adminFetch(sb, "/api/admin/billing", { method: "POST", body: JSON.stringify({ action: "cancel", code: t.code, confirm: typed, reason }) }); A.toast("Cancellation scheduled"); close(); A.reload(); } catch (e) { A.toast(e.message); } } })}>Cancel at period end</button>
      <button className="btn danger sm" onClick={() => A.confirm({ title: "Cancel now", body: "Stop Premium for " + t.name + " immediately.", reason: true, requireText: t.name, danger: true, onConfirm: async ({ reason, typed }) => { try { await adminFetch(sb, "/api/admin/billing", { method: "POST", body: JSON.stringify({ action: "cancel_now", code: t.code, confirm: typed, reason }) }); A.toast("Subscription canceled"); close(); A.reload(); } catch (e) { A.toast(e.message); } } })}>Cancel now</button>
      </div></div> : null}
  </div></Scrim>;
}

function Announcements() {
  const A = useA(), an = useRef(null);
  const st = useLoad(async () => { const r = await sb.from("announcements").select("*").order("created_at", { ascending: false }).limit(50); if (r.error) throw r.error; return r.data; }, []);
  const post = async e => { e.preventDefault(); const f = an.current; const r = await sb.from("announcements").insert({ title: f.querySelector("#an-t").value.trim(), body: f.querySelector("#an-b").value.trim() || null, link: f.querySelector("#an-l").value.trim() || null }); if (r.error) return A.toast(r.error.message); A.toast("Posted"); A.reload(); };
  return <Screen st={st} retry={A.reload}>{rows => <>
    <PageHead title="Announcements" purpose="A short note at the top of everyone's Today screen. Families can dismiss it." />
    {canEdit(A.me) ? <form className="card" ref={an} onSubmit={post} style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
      <div className="field"><label htmlFor="an-t">Title</label><input id="an-t" maxLength={120} required /></div>
      <div className="field"><label htmlFor="an-b">Message</label><textarea id="an-b" rows={2} maxLength={600} /></div>
      <div className="field"><label htmlFor="an-l">Link (optional)</label><input id="an-l" maxLength={300} /></div>
      <button className="btn sm" style={{ alignSelf: "flex-start" }}>Post announcement</button>
    </form> : null}
    {rows.length ? <div className="card"><div className="list">{rows.map(x => <div key={x.id} className="li"><div className="t"><b>{x.title}</b><small>{x.body || ""} · {fmtD(x.created_at)}</small></div>
      {canEdit(A.me) ? <button className={"btn " + (x.active ? "ghost" : "") + " sm"} onClick={async () => { await sb.from("announcements").update({ active: !x.active }).eq("id", x.id); A.reload(); }}>{x.active ? "Hide" : "Show again"}</button> : <Badge s={x.active ? "active" : "none"}>{x.active ? "Showing" : "Hidden"}</Badge>}</div>)}</div></div> : <Empty>No announcements yet. Post one when you have news for families.</Empty>}
  </>}</Screen>;
}

const TK_STATUS = { open: "Needs reply", waiting: "Waiting on family", resolved: "Resolved" };
const TK_CAT = { question: "Question", bug: "Bug", billing: "Billing", account: "Account", idea: "Idea", other: "Other" };
const SUPPORT = { f: "open", q: "", openTicket: null };
function Support() {
  const A = useA(), [f, setF] = useState(SUPPORT.f), [q, dq, setQ] = useSearch(SUPPORT.q), [tab, setTab] = useState("tickets"), [openId, setOpenId] = useState(null);
  const st = useLoad(async () => {
    const [tickets, deletions] = await Promise.all([
      rpc("admin_tickets", { p_status: f, p_q: dq.trim() }),
      rpc("admin_deletion_requests").catch(() => [])
    ]);
    return { tickets, deletions };
  }, [f, dq, tab]);
  useEffect(() => { if (st.d && SUPPORT.openTicket) { const id = SUPPORT.openTicket; SUPPORT.openTicket = null; setOpenId(id); } }, [st.d]);
  useEffect(() => { if (st.d?.tickets?.length && !openId) setOpenId(st.d.tickets[0].id); }, [st.d, openId]);
  return <>
    <PageHead title="Support" purpose="A shared inbox for app and website requests, plus deletion requests." action={<div className="row"><button className="btn ghost sm" onClick={() => A.overlay({ kind: "saved" })}>Saved replies</button><button className="btn sm" id="tn" onClick={() => A.overlay({ kind: "newticket" })}>New ticket</button></div>} />
    <div className="seg" style={{ marginBottom: 12 }}>{[["tickets", "Inbox"], ["deletions", "Deletion requests"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === "tickets" ? <>
      <div className="between" style={{ flexWrap: "wrap", gap: 10, marginBottom: 12 }}><div className="seg">{[["open", "Needs reply"], ["waiting", "Waiting"], ["mine", "Mine"], ["resolved", "Resolved"], ["all", "All"]].map(([k, l]) => <button key={k} className={f === k ? "on" : ""} onClick={() => { SUPPORT.f = k; setF(k); setOpenId(null); }}>{l}</button>)}</div>
        <input className="search" id="q" placeholder="Search subject, email or number" value={q} onChange={e => { SUPPORT.q = e.target.value; setQ(e.target.value); }} /></div>
      <Screen st={st} retry={A.reload}>{({ tickets }) => tickets.length ? <div className="inbox">
        <div className="inbox-list">{tickets.map(t => <button key={t.id} className={"inbox-item" + (openId === t.id ? " on" : "")} onClick={() => setOpenId(t.id)}>
          <div className="between"><b>{t.subject}</b><Badge s={t.status}>{TK_STATUS[t.status] || t.status}</Badge></div>
          <small>{t.name || t.email} · #{t.number} · {ago(t.updated_at)}</small>
          <div className="sub">{t.preview || ""}</div>
        </button>)}</div>
        <div className="inbox-read">{openId ? <TicketPane id={openId} /> : <p className="sub">Pick a request to read and reply.</p>}</div>
      </div> : <Empty>{f === "open" ? "Nothing needs a reply." : "No requests here."}</Empty>}</Screen>
    </> : <Screen st={st} retry={A.reload}>{({ deletions }) => {
      const rows = deletions || [];
      return rows.length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>Email</th><th>Type</th><th>Families</th><th>Requested</th><th>Auto erase</th><th>Status</th></tr></thead>
        <tbody>{rows.map(d => <tr key={d.id} className="click" onClick={() => A.overlay({ kind: "deletion", d })}><td>{d.email || "Removed"}</td><td>{d.kind === "family" ? "Closed a family" : "Deleted their account"}</td><td>{(d.tribes || []).join(", ") || "No family"}</td><td>{fmtD(d.requested_at)}</td><td>{fmtD(d.purge_after)}</td><td>{d.canceled_at ? <Badge s="done">Kept</Badge> : d.done_at ? <Badge s="done">Done</Badge> : <Badge s="waiting">Waiting</Badge>}</td></tr>)}</tbody></table></div>
        : <Empty>No deletion requests. When someone deletes an account or family, it will wait here for 30 days.</Empty>;
    }}</Screen>}
  </>;
}

function DeletionDrawer({ d, close }) {
  const A = useA();
  const open = !d.done_at && !d.canceled_at;
  return <Scrim close={close} label="Deletion request"><div className="drawer">
    <div className="between"><div><h1>{d.email || "Removed"}</h1><p className="sub">{d.kind === "family" ? "Closed a family" : "Deleted their account"}</p></div><button className="btn ghost sm" data-x="">Close</button></div>
    <dl className="dl"><dt>Requested</dt><dd>{fmtDT(d.requested_at)}</dd><dt>Auto erase</dt><dd>{fmtDT(d.purge_after)}</dd><dt>Families</dt><dd>{(d.tribes || []).join(", ") || "No family"}</dd></dl>
    <p className="sub">People lose access right away. Data is erased after 30 days unless you erase now or keep the account.</p>
    {open && canBill(A.me) ? <div className="row" style={{ flexWrap: "wrap" }}>
      <button className="btn ghost sm" onClick={() => A.confirm({ title: "Keep this account", body: "Cancel the deletion and restore access if the data is still here.", reason: true, onConfirm: async ({ reason }) => { try { await adminFetch(sb, "/api/admin/deletion", { method: "POST", body: JSON.stringify({ id: d.id, reason }) }); A.toast("Deletion canceled"); close(); A.reload(); } catch (e) { A.toast(e.message); } } })}>Keep account</button>
      <button className="btn danger sm" onClick={() => A.confirm({ title: "Erase now", body: "Permanently erase this request now. This cannot be undone.", reason: true, requireText: d.email || "ERASE", danger: true, onConfirm: async () => { try { await rpc("admin_purge_deletion", { p_id: d.id }); A.toast("Permanently erased"); close(); A.reload(); } catch (e) { A.toast(e.message); } } })}>Erase now</button>
    </div> : null}
  </div></Scrim>;
}

function TicketPane({ id, close }) {
  const A = useA(), [d, setD] = useState(null), [n, setN] = useState(0), [busy, setBusy] = useState(""), body = useRef(null), note = useRef(null);
  useEffect(() => { Promise.all([sb.from("tickets").select("*").eq("id", id).maybeSingle(), sb.from("ticket_messages").select("*").eq("ticket_id", id).order("created_at"), sb.from("admin_emails").select("email"), sb.from("saved_replies").select("*").order("title")])
    .then(([tr, mr, ar, sr]) => { if (!tr.data) { A.toast("Couldn't open that ticket"); close?.(); return; } setD({ t: tr.data, msgs: mr.data || [], admins: (ar.data || []).map(a => a.email), saved: sr.data || [] }); }); }, [id, n]);
  if (!d) return <p className="sub">Loading request</p>;
  const { t, msgs, admins, saved } = d, inApp = !!t.user_id;
  async function upd(e) { const f = e.target.closest(".ticket-pane"), g = s => f.querySelector(s).value; await rpc("admin_ticket_update", { p_ticket: id, p_status: g("#t-st"), p_priority: g("#t-pr"), p_category: g("#t-ca"), p_assignee: g("#t-as") }); A.toast("Saved"); A.refreshCounts(); A.reload(); }
  const send = async (e, status) => {
    e.preventDefault();
    const text = body.current.value.trim(), internal = note.current.checked;
    if (!text) return body.current.focus();
    setBusy(status);
    try { await rpc("admin_ticket_reply", { p_ticket: id, p_body: text, p_internal: internal, p_status: status }); }
    catch (x) { setBusy(""); return A.toast(x.message || "Couldn't send"); }
    A.toast(internal ? "Note added" : t.source === "website" || (!t.user_id && t.source !== "app") ? "Reply saved. It will be emailed shortly." : status === "resolved" ? "Sent and resolved" : "Reply sent");
    A.refreshCounts(); body.current.value = ""; note.current.checked = false; setBusy(""); setN(n + 1); A.reload();
  };
  return <div className="ticket-pane" key={id}>
    <div className="ticket-head"><div className="between"><div><p className="sub" style={{ margin: 0 }}>#{t.number} · {fmtD(t.created_at)}</p><h1>{t.subject}</h1></div>{close ? <button className="btn ghost sm" data-x="">Close</button> : null}</div>
    <div className="ticket-who"><b>{t.name || t.email}</b> <span className="sub">{t.name ? t.email : ""}</span></div></div>
    <div className="ctl">
      <div className="field"><label htmlFor="t-st">Status</label><select id="t-st" defaultValue={t.status} onChange={upd}>{Object.entries(TK_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div className="field"><label htmlFor="t-pr">Priority</label><select id="t-pr" defaultValue={t.priority} onChange={upd}>{[["low", "Low"], ["normal", "Normal"], ["high", "High"], ["urgent", "Urgent"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div className="field"><label htmlFor="t-ca">Type</label><select id="t-ca" defaultValue={t.category} onChange={upd}>{Object.entries(TK_CAT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div className="field"><label htmlFor="t-as">Owner</label><select id="t-as" defaultValue={t.assignee || ""} onChange={upd}><option value="">Nobody</option>{admins.map(a => <option key={a} value={a}>{a}</option>)}</select></div>
    </div>
    <div className="thread">{msgs.map(x => <div key={x.id} className={"msg " + (x.internal ? "note" : x.author)}><div className="who"><b>{x.internal ? "Internal note · " : ""}{x.author === "team" ? (x.author_email || "Team") : (t.name || t.email)}</b><span>{ago(x.created_at)}</span></div>{x.body}</div>)}</div>
    {canEdit(A.me) ? <form id="tk-form" style={{ display: "flex", flexDirection: "column", gap: 10 }} onSubmit={e => send(e, "waiting")}>
      {saved.length ? <select aria-label="Insert a saved reply" defaultValue="" onChange={e => { const r = saved.find(x => String(x.id) === e.target.value); if (r) { body.current.value = (body.current.value ? body.current.value + "\n\n" : "") + r.body; } }}><option value="">Insert a saved reply</option>{saved.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}</select> : null}
      <textarea id="t-body" ref={body} rows={6} maxLength={5000} placeholder={t.source === "website" || (!t.user_id && t.source !== "app") ? "Write a reply. It will be emailed to them." : "Write a reply. They'll see it in the app."} />
      <label className="row"><input type="checkbox" id="t-note" ref={note} /> Internal note (only the team sees it)</label>
      <div className="row"><button className="btn" disabled={!!busy} onClick={e => send(e, "waiting")}>Send</button><button type="button" className="btn ghost" disabled={!!busy} onClick={e => send(e, "resolved")}>Send and resolve</button></div>
    </form> : <p className="sub">Read only. You can look, not reply.</p>}
  </div>;
}
function TicketDrawer({ id, close }) {
  return <Scrim close={close} label="Support request"><div className="drawer"><TicketPane id={id} close={close} /></div></Scrim>;
}

function NewTicketModal({ close }) {
  const A = useA(), f = useRef(null);
  const submit = async e => {
    e.preventDefault();
    const g = s => f.current.querySelector(s).value.trim();
    try {
      const r = await rpc("admin_ticket_new", { p_email: g("#n-e"), p_subject: g("#n-s"), p_body: g("#n-b"), p_category: g("#n-c") });
      close(); A.toast("Ticket #" + r.number + " created"); SUPPORT.f = "waiting"; SUPPORT.openTicket = r.id; A.go("support", true);
    } catch (x) { A.toast(x.message || "Couldn't create it"); }
  };
  return <Scrim center close={close} label="New ticket"><form className="modal" ref={f} onSubmit={submit}><h1>New ticket</h1>
    <div className="field"><label htmlFor="n-e">Email</label><input id="n-e" type="email" required /></div>
    <div className="field"><label htmlFor="n-s">Subject</label><input id="n-s" maxLength={140} required /></div>
    <div className="field"><label htmlFor="n-c">Type</label><select id="n-c">{Object.entries(TK_CAT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
    <div className="field"><label htmlFor="n-b">Message</label><textarea id="n-b" rows={5} maxLength={5000} required /></div>
    <div className="row" style={{ justifyContent: "flex-end" }}><button type="button" className="btn ghost" data-x="">Cancel</button><button className="btn">Create</button></div></form></Scrim>;
}
function SavedRepliesModal({ close }) {
  const A = useA(), [list, setList] = useState(null), [n, setN] = useState(0), f = useRef(null);
  useEffect(() => { sb.from("saved_replies").select("*").order("title").then(r => setList(r.data || [])); }, [n]);
  if (!list) return null;
  const add = async e => { e.preventDefault(); const q = await sb.from("saved_replies").insert({ title: f.current.querySelector("#s-t").value.trim(), body: f.current.querySelector("#s-b").value.trim() }); if (q.error) return A.toast(q.error.message); f.current.reset(); setN(n + 1); };
  return <Scrim center close={close} label="Saved replies"><div className="modal"><div className="between"><h1>Saved replies</h1><button className="btn ghost sm" data-x="">Done</button></div>
    <div className="list">{list.length ? list.map(x => <div key={x.id} className="li"><div className="t"><b>{x.title}</b><small style={{ whiteSpace: "pre-wrap" }}>{x.body}</small></div>{canEdit(A.me) ? <button className="btn danger sm" onClick={async () => { await sb.from("saved_replies").delete().eq("id", x.id); setN(n + 1); }}>Delete</button> : null}</div>) : <div className="sub">None yet.</div>}</div>
    {canEdit(A.me) ? <form ref={f} onSubmit={add} style={{ display: "flex", flexDirection: "column", gap: 10 }}><div className="field"><label htmlFor="s-t">Title</label><input id="s-t" required /></div><div className="field"><label htmlFor="s-b">Reply</label><textarea id="s-b" rows={4} required /></div><button className="btn">Save</button></form> : null}
  </div></Scrim>;
}

function Communications() {
  const A = useA(), [tab, setTab] = useState("email"), [q, setQ] = useState(""), [preview, setPreview] = useState(null), [previewId, setPreviewId] = useState(null);
  const st = useLoad(async () => {
    const [email, push, templates] = await Promise.all([
      rpc("admin_email_log", { p_q: q, p_limit: 50, p_offset: 0 }),
      rpc("admin_push_log", { p_q: q, p_limit: 50, p_offset: 0 }),
      adminFetch(sb, "/api/admin/templates").catch(() => ({ templates: [] }))
    ]);
    return { email, push, templates: templates.templates || [] };
  }, [q, tab]);
  const openPreview = async id => {
    try {
      setPreviewId(id);
      setPreview(await adminFetch(sb, "/api/admin/templates?name=" + encodeURIComponent(id)));
      requestAnimationFrame(() => document.getElementById("email-preview")?.scrollIntoView({ block: "nearest" }));
    } catch (e) { A.toast(e.message); }
  };
  return <>
    <PageHead title="Communications" purpose="Email and push that already went out, plus previews of the templates families receive." />
    <div className="seg" style={{ marginBottom: 12 }}>{[["email", "Email log"], ["push", "Push log"], ["templates", "Templates"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab !== "templates" ? <input className="search" placeholder="Filter messages" value={q} onChange={e => setQ(e.target.value)} style={{ marginBottom: 12 }} /> : null}
    <Screen st={st} retry={A.reload}>{({ email, push, templates }) => {
      if (tab === "templates") return <div className="grid two"><div className="card"><h2>Templates</h2><div className="list">{templates.map(t => <button key={t.id} className={"li template-row" + (previewId === t.id ? " on" : "")} style={{ width: "100%", textAlign: "left" }} onClick={() => openPreview(t.id)}><div className="t"><b>{t.name || TEMPLATE_LABEL[t.id] || t.subject}</b><small>{t.subject}</small></div></button>)}</div></div>
        <div className="card" id="email-preview"><h2>Preview</h2>{preview ? <><p className="sub">{preview.subject}</p><div className="preview"><iframe title="Email preview" srcDoc={preview.html} /></div></> : <p className="sub">Pick a template to preview the real email families receive. Sample names are used. No mail is sent.</p>}</div></div>;
      const pack = tab === "email" ? email : push;
      const rows = pack?.rows || [];
      return rows.length ? <><div className="tblwrap"><table className="tbl"><thead><tr><th>Message</th><th>Sent</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}><td><b>{r.label || (tab === "email" ? emailKindLabel(r.key) : pushKindLabel(r.key))}</b>{r.who ? <div className="sub">{r.who}</div> : null}</td><td>{fmtDT(r.sent_at)}</td></tr>)}</tbody></table></div><p className="sub">{pack.total} messages</p></>
        : <Empty>{tab === "email" ? "No emails logged yet. Lifecycle mail is recorded here after it sends." : "No push reminders logged yet."}</Empty>;
    }}</Screen>
  </>;
}

const CHANNEL = { paid: "Paid ads", organic: "Organic search", social: "Social", referral: "Referral", email: "Email", partner: "Partner", direct: "Direct", unknown: "Not tracked" };
const PLATFORMS = ["meta", "google", "tiktok", "apple_search_ads", "reddit", "other"];
function Analytics() {
  const A = useA(), [tab, setTab] = useState(() => (typeof location !== "undefined" && location.hash.includes("marketing") ? "marketing" : "traffic"));
  const [days, setDays] = useState(30), [mdays, setMdays] = useState(30), [err, setErr] = useState(""), sf = useRef(null), cf = useRef(null);
  const st = useLoad(async () => {
    if (tab === "traffic") return { traffic: await rpc("admin_traffic", { p_days: days }) };
    return { marketing: await rpc("admin_marketing", { p_days: mdays }) };
  }, [tab, days, mdays]);
  const importSpend = async e => {
    e.preventDefault(); setErr("");
    try { const rows = parseSpend(await sf.current.querySelector("#s-file").files[0].text(), sf.current.querySelector("#s-pl").value); const n = await rpc("admin_import_spend", { p_rows: rows }); A.toast(`Imported ${n} rows`); A.reload(); }
    catch (x) { setErr(x.message || "Could not import"); }
  };
  const saveCampaign = async e => {
    e.preventDefault(); const g = s => cf.current.querySelector(s).value; const c = v => { v = String(v || "").replace(/[$,\s]/g, ""); return v ? Math.round(Number(v) * 100) : null; };
    try { await rpc("admin_campaign_save", { p: { name: g("#c-n").trim(), utm_campaign: g("#c-u").trim() || null, platform: g("#c-p"), channel: "paid", budget_cents: c(g("#c-b")), target_cac_cents: c(g("#c-t")), start_date: g("#c-s") || null, end_date: g("#c-e") || null, status: "active" } }); A.toast("Campaign saved"); A.reload(); }
    catch (x) { A.toast(x.message); }
  };
  return <>
    <PageHead title="Analytics" purpose="Traffic, growth, and what marketing spend brings back." />
    <div className="seg" style={{ marginBottom: 12 }}>{[["traffic", "Traffic"], ["marketing", "Marketing"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === "traffic" ? <Screen st={st} retry={A.reload}>{({ traffic: t }) => {
      if (!t) return <Loading />;
      const signups = (t.sources || []).reduce((a, x) => a + Number(x.signups), 0);
      const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "0%";
      return <>
        <div className="between" style={{ marginBottom: 12 }}><div className="seg">{[[7, "7 days"], [30, "30 days"], [90, "90 days"]].map(([d, l]) => <button key={d} className={days === d ? "on" : ""} onClick={() => setDays(d)}>{l}</button>)}</div></div>
        <div className="grid kpis"><Kpi l="Visitors" v={t.visitors} d={`${t.views} page views`} /><Kpi l="Opened the app" v={t.app_opens} d={`${pct(t.app_opens, t.visitors)} of visitors`} /><Kpi l="New families" v={signups} d={`${pct(signups, t.visitors)} of visitors`} /></div>
        <div className="card" style={{ marginTop: 14 }}><h2>Visitors per day</h2><BarChart rows={t.daily || []} o={{ key: "visitors", aria: "Daily visitors", yLabel: "Visitors" }} /></div>
        <div className="grid two"><div className="card"><h2>Where they came from</h2>{(t.sources || []).length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>Source</th><th className="num">Visitors</th><th className="num">New families</th></tr></thead><tbody>{t.sources.map((x, i) => <tr key={i}><td>{x.src === "unknown" ? "Not tracked" : x.src}</td><td className="num tab">{x.visitors}</td><td className="num tab">{x.signups}</td></tr>)}</tbody></table></div> : <div className="empty">No visits yet.</div>}</div>
          <div className="card"><h2>Top pages</h2>{(t.pages || []).length ? <div className="bars">{t.pages.map((x, i) => <div key={i} className="r"><span>{x.path}</span><span className="t"><i style={{ width: "60%" }} /></span><span className="tab">{x.views}</span></div>)}</div> : <div className="empty">No visits yet.</div>}</div></div>
      </>;
    }}</Screen> : <Screen st={st} retry={A.reload}>{({ marketing: d }) => {
      if (!d) return <Loading />;
      const usd = n => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
      const spend = (d.spend || []).reduce((a, r) => a + r.spend_cents, 0) / 100;
      const signups = (d.channels || []).reduce((a, r) => a + r.signups, 0);
      return <>
        <div className="row" style={{ marginBottom: 12 }}>{[7, 30, 90, 365].map(n => <button key={n} className={"btn " + (n === mdays ? "" : "ghost") + " sm"} onClick={() => setMdays(n)}>{n === 365 ? "1 year" : n + " days"}</button>)}</div>
        <div className="grid kpis"><Kpi l="New families" v={signups} d={`${d.attributed_share ?? 0}% have a known source`} /><Kpi l="Ad spend" v={usd(spend)} d={`${(d.spend || []).length} platforms`} /><Kpi l="New paying" v={d.new_paying} d="" /></div>
        <div className="card" style={{ marginTop: 14 }}><h2>New families by day</h2><BarChart rows={(d.daily || []).map(x => ({ day: x.date, signups: x.signups }))} o={{ key: "signups", aria: "New families per day", yLabel: "Families" }} /></div>
        <div className="card" style={{ marginTop: 14 }}><h2>Channels</h2><div className="tblwrap"><table className="tbl"><thead><tr><th>Channel</th><th className="num">Families</th><th className="num">Paying</th></tr></thead><tbody>{(d.channels || []).map((c, i) => <tr key={i}><td>{CHANNEL[c.channel] || c.channel}</td><td className="num tab">{c.signups}</td><td className="num tab">{c.paid}</td></tr>)}</tbody></table></div></div>
        {canEdit(A.me) && A.me?.role !== "support" ? <div className="grid two">
          <div className="card"><h2>Import ad spend</h2><form ref={sf} onSubmit={importSpend} style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}><input id="s-file" type="file" accept=".csv,text/csv" required /><select id="s-pl"><option value="">Platform: from the file</option>{PLATFORMS.map(p => <option key={p} value={p}>{p.replace(/_/g, " ")}</option>)}</select><button className="btn sm">Import spend</button><p className="err">{err}</p></form></div>
          <div className="card"><h2>Plan a campaign</h2><form ref={cf} onSubmit={saveCampaign} className="grid" style={{ marginTop: 10 }}><input id="c-n" className="search" placeholder="Name" required /><input id="c-u" className="search" placeholder="utm_campaign tag" /><select id="c-p">{PLATFORMS.map(p => <option key={p} value={p}>{p.replace(/_/g, " ")}</option>)}</select><input id="c-b" className="search" placeholder="Budget ($)" /><input id="c-t" className="search" placeholder="Target cost per paying ($)" /><input id="c-s" type="date" /><input id="c-e" type="date" /><button className="btn sm">Save campaign</button></form></div>
        </div> : null}
      </>;
    }}</Screen>}
  </>;
}

function Health() {
  const A = useA();
  const st = useLoad(async () => {
    const [jobs, errors, status, ops] = await Promise.all([
      rpc("admin_jobs"), rpc("admin_errors", { p_days: 7 }),
      adminFetch(sb, "/api/admin/status").catch(() => null),
      rpc("admin_ops").catch(() => null)
    ]);
    return { jobs, errors, status, ops };
  }, []);
  return <Screen st={st} retry={A.reload}>{({ jobs, errors, status, ops }) => {
    const run = name => (jobs.runs || []).find(r => r.job === name);
    const cfg = status?.configured || {};
    const flag = (ok, label) => <div className="li"><div className="t"><b>{label}</b></div><Badge s={ok ? "active" : "waiting"}>{ok ? "Set" : "Missing"}</Badge></div>;
    return <>
      <PageHead title="System health & jobs" purpose="Uptime, scheduled jobs, integrations, and recent browser errors." action={<button className="btn ghost sm" onClick={A.reload}>Refresh</button>} />
      <div className="grid kpis">
        <Kpi l="Database" v={status?.health?.database ? "Up" : "Down"} d="sample family read" />
        <Kpi l="Push devices" v={jobs.push_devices ?? 0} d="active reminder devices" />
        <Kpi l="Sitter links" v={jobs.sitter_links ?? 0} d="still open" />
        <Kpi l="Calendar feeds" v={jobs.calendar_feeds ?? 0} d="families with a feed" />
      </div>
      <div className="grid two">
        <div className="card"><h2>Scheduled jobs</h2>
          <div className="list">
            <div className="li"><div className="t"><b>Reminders</b><small>Every 5 minutes. Last run {run("reminders")?.last_finished_at ? fmtDT(run("reminders").last_finished_at) : "not recorded yet"}{jobs.push_last ? ". Last push " + ago(jobs.push_last) : ""}</small></div><Badge s={run("reminders")?.last_ok === false ? "canceled" : run("reminders")?.last_finished_at ? "active" : "waiting"}>{run("reminders")?.last_ok === false ? "Failed" : run("reminders")?.last_finished_at ? "OK" : "Not recorded"}</Badge></div>
            <div className="li"><div className="t"><b>Daily metrics</b><small>8:30 PM ET. {run("daily-metrics")?.last_finished_at ? "Last run " + fmtDT(run("daily-metrics").last_finished_at) : jobs.metrics_last ? "Last computed " + fmtDT(jobs.metrics_last) : "Last run not recorded yet"}</small></div><Badge s={run("daily-metrics")?.last_ok === false ? "canceled" : run("daily-metrics")?.last_finished_at ? "active" : "waiting"}>{run("daily-metrics")?.last_ok === false ? "Failed" : run("daily-metrics")?.last_finished_at ? "OK" : "Not recorded"}</Badge></div>
            <div className="li"><div className="t"><b>Daily database backup</b><small>Runs on GitHub. Last successful run is on the workflow page.</small></div><a className="btn ghost sm" href="https://github.com/Hey-Tribe/heytribe-app/actions/workflows/backup.yml" target="_blank" rel="noopener">Open workflow</a></div>
          </div>
          {canBill(A.me) ? <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>
            <button className="btn ghost sm" onClick={() => A.confirm({ title: "Run reminders now", body: "Send due reminders and queued email now.", reason: true, requireText: "RUN", onConfirm: async ({ reason, typed }) => { try { await adminFetch(sb, "/api/admin/jobs", { method: "POST", body: JSON.stringify({ job: "reminders", reason, confirm: typed }) }); A.toast("Reminders ran"); A.reload(); } catch (e) { A.toast(e.message); } } })}>Run reminders now</button>
            <button className="btn ghost sm" onClick={() => A.confirm({ title: "Run daily metrics now", body: "Recompute daily numbers and run the deletion purge.", reason: true, requireText: "RUN", onConfirm: async ({ reason, typed }) => { try { await adminFetch(sb, "/api/admin/jobs", { method: "POST", body: JSON.stringify({ job: "daily-metrics", reason, confirm: typed }) }); A.toast("Daily metrics ran"); A.reload(); } catch (e) { A.toast(e.message); } } })}>Run daily metrics now</button>
          </div> : null}
          {run("reminders")?.last_error ? <p className="err">{run("reminders").last_error}</p> : null}
        </div>
        <div className="card"><h2>Integrations</h2><div className="list">
          {flag(cfg.email, "Email (Resend)")}{flag(cfg.stripe, "Stripe")}{flag(cfg.cron, "Cron secret")}{flag(cfg.web_push, "Web push")}{flag(cfg.apple_signin, "Sign in with Apple")}{flag(cfg.google_play, "Google Play")}{flag(cfg.secret_key, "Database secret key")}
        </div></div>
      </div>
      <Waiting what="Supabase Pro" who="paid plan">Leaked password protection and longer backups need the Pro plan.</Waiting>
      <Waiting what="native store builds" who="held">Do not start Expo or EAS builds from here. Phone apps are not released yet.</Waiting>
      <div className="card" style={{ marginTop: 14 }}><h2>Browser errors, last 7 days</h2>
        {(errors || []).length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>Message</th><th>Where</th><th className="num">Times</th><th>Last seen</th></tr></thead>
          <tbody>{errors.map((r, i) => <tr key={i}><td>{r.message}</td><td>{({ site: "Website", app: "App", admin: "Admin" }[r.area] || r.area)} {r.path || ""}</td><td className="num tab">{r.n}</td><td>{ago(r.last_at)}</td></tr>)}</tbody></table></div> : <div className="empty">No errors in the last 7 days.</div>}
      </div>
      {ops ? <div className="grid two"><div className="card"><h2>Open sitter links</h2><p className="sub">Tokens stay hidden. You see which families have a live link.</p><div className="list">{(ops.sitter_links || []).filter(s => s.active).length ? (ops.sitter_links || []).filter(s => s.active).slice(0, 12).map((s, i) => <div key={i} className="li"><div className="t"><b>{s.name}</b><small>expires {fmtDT(s.expires_at)}</small></div></div>) : <p className="sub">No open sitter links.</p>}</div></div>
        <div className="card"><h2>Closed families waiting</h2><div className="list">{(ops.closed_families || []).length ? ops.closed_families.map(f => <div key={f.code} className="li"><div className="t"><b>{f.name}</b><small>closed {fmtD(f.deleted_at)}</small></div></div>) : <div className="sub">No closed families waiting.</div>}</div></div></div> : null}
    </>;
  }}</Screen>;
}

const ROLES = [["owner", "Owner"], ["admin", "Admin"], ["support", "Support"], ["marketing", "Marketing"], ["readonly", "Read only"]];
function Settings() {
  const A = useA(), me = A.me, owner = me?.role === "owner", avf = useRef(null), tf = useRef(null);
  const st = useLoad(async () => {
    const [av, team, status] = await Promise.all([
      sb.from("app_versions").select("*").order("platform"),
      rpc("admin_team"),
      adminFetch(sb, "/api/admin/status").catch(() => null)
    ]);
    return { av: av.data || [], team, status };
  }, []);
  const saveAv = async e => { e.preventDefault(); for (const inp of avf.current.querySelectorAll("[data-av]")) { const r = await sb.from("app_versions").update({ min_version: inp.value.trim(), updated_at: new Date().toISOString() }).eq("platform", inp.dataset.av); if (r.error) { A.toast(r.error.message); return; } } A.toast("Saved"); };
  return <Screen st={st} retry={A.reload}>{({ av, team, status }) => <>
    <PageHead title="Settings" purpose="Team, phone app versions, and where the rest of the stack lives." />
    <div className="card"><h2>Team</h2><p className="sub">Who can open this admin and what they can do.</p>
      <div className="tblwrap" style={{ marginTop: 10 }}><table className="tbl"><thead><tr><th>Email</th><th>Role</th><th>Login</th><th>Last sign-in</th></tr></thead>
        <tbody>{(team || []).map(r => <tr key={r.email}><td>{r.email}{r.email === me?.email ? " (you)" : ""}</td><td>{owner && r.email !== me?.email ? <select defaultValue={r.role} onChange={async e => { try { await rpc("admin_team_set", { p_email: r.email, p_role: e.target.value }); A.toast("Role saved"); A.reload(); } catch (x) { A.toast(x.message); } }}>{ROLES.map(x => <option key={x[0]} value={x[0]}>{x[1]}</option>)}</select> : (ROLE_LABEL[r.role] || r.role)}</td><td>{r.linked ? "Linked" : "Not signed in yet"}</td><td>{fmtD(r.last_sign_in)}</td></tr>)}</tbody></table></div>
      {owner ? <form ref={tf} className="row" style={{ marginTop: 12, flexWrap: "wrap" }} onSubmit={async e => { e.preventDefault(); try { await rpc("admin_team_set", { p_email: tf.current.querySelector("#t-em").value, p_role: tf.current.querySelector("#t-ro").value }); A.toast("Added"); A.reload(); } catch (x) { A.toast(x.message); } }}><input id="t-em" className="search" type="email" placeholder="name@example.com" required /><select id="t-ro" defaultValue="support">{ROLES.map(x => <option key={x[0]} value={x[0]}>{x[1]}</option>)}</select><button className="btn sm">Add</button></form> : <p className="sub">Only an owner can add people or change roles.</p>}
    </div>
    <div className="card" style={{ marginTop: 14 }}><h2>Phone app minimum version</h2><p className="sub">Older phone apps see an update screen. 0.0.0 turns it off. Native store builds stay held.</p>
      <form ref={avf} onSubmit={saveAv} className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>{av.map(x => <label key={x.platform} className="field">{x.platform === "ios" ? "iPhone" : "Android"}<input className="search" data-av={x.platform} defaultValue={x.min_version} required style={{ width: 120 }} /></label>)}{canEdit(A.me) ? <button className="btn sm">Save</button> : null}</form>
    </div>
    <div className="card" style={{ marginTop: 14 }}><h2>Keys</h2><p className="sub">This page shows whether a key is set. It never shows the value.</p>
      <div className="list">{Object.entries(status?.configured || {}).map(([k, v]) => <div key={k} className="li"><div className="t"><b>{KEY_LABEL[k] || k.replace(/_/g, " ")}</b></div><Badge s={v ? "active" : "waiting"}>{v ? "Set" : "Missing"}</Badge></div>)}</div>
    </div>
    <Waiting what="lawyer review of Privacy, Terms, kids and age" who="counsel">Keep this held until counsel signs off.</Waiting>
    <div className="card" style={{ marginTop: 14 }}><h2>Links</h2><div className="list">
      <div className="li"><div className="t"><b>Website</b><small><a href="https://www.heytribe.app" target="_blank" rel="noopener">www.heytribe.app</a></small></div></div>
      <div className="li"><div className="t"><b>App</b><small><a href="https://www.heytribe.app/app/" target="_blank" rel="noopener">Open the app</a></small></div></div>
      <div className="li"><div className="t"><b>Stripe</b><small><a href="https://dashboard.stripe.com" target="_blank" rel="noopener">Stripe dashboard</a></small></div></div>
    </div></div>
  </>}</Screen>;
}

function Audit() {
  const A = useA(), [q, setQ] = useState(""), [action, setAction] = useState(""), [page, setPage] = useState(0);
  const st = useLoad(() => rpc("admin_audit_list", { p_q: q, p_action: action, p_limit: 50, p_offset: page * 50 }), [q, action, page]);
  if (A.me?.role !== "owner" && A.me?.role !== "admin") return <Empty>Only owners and admins can open the audit log.</Empty>;
  return <>
    <PageHead title="Audit log" purpose="Every admin change, newest first. Entries cannot be edited or deleted." action={<button className="btn ghost sm" onClick={async () => { const d = await rpc("admin_audit_list", { p_q: q, p_action: action, p_limit: 100, p_offset: 0 }); downloadCsv("hey-tribe-audit.csv", d.rows || []); await rpc("admin_log", { p_action: "audit.export", p_target_type: "audit", p_reason: "CSV export" }); }}>Export CSV</button>} />
    <div className="toolbar"><input className="search" placeholder="Search who, what, or id" value={q} onChange={e => { setPage(0); setQ(e.target.value); }} />
      <Screen st={st}>{d => <select className="plain" value={action} onChange={e => { setPage(0); setAction(e.target.value); }}><option value="">All actions</option>{(d.actions || []).map(a => <option key={a} value={a}>{auditActionLabel(a)}</option>)}</select>}</Screen></div>
    <Screen st={st} retry={A.reload}>{d => (d.rows || []).length ? <><div className="tblwrap"><table className="tbl"><thead><tr><th>When</th><th>Who</th><th>What</th><th>On</th><th>Reason</th></tr></thead>
      <tbody>{d.rows.map((x, i) => <tr key={i}><td>{fmtDT(x.at)}</td><td>{x.admin_email || "System"}</td><td>{auditActionLabel(x.action)}</td><td>{targetLabel(x.target_type, x.target_id)}</td><td>{x.reason || ""}</td></tr>)}</tbody></table></div>
      <div className="pager"><span className="sub">{d.total} entries</span><button className="btn ghost sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><button className="btn ghost sm" disabled={(page + 1) * 50 >= d.total} onClick={() => setPage(p => p + 1)}>Next</button></div></> : <Empty>Nothing logged yet.</Empty>}</Screen>
  </>;
}

const LANES = { now: ["now", "Now", "replied"], next: ["next", "Next", "new"], later: ["later", "Later", "none"], done: ["done", "Done", "done"], declined: ["declined", "Declined", "none"] };
const COLS = Object.values(LANES).map(([k, l]) => [k, l]);
const PRIOS = [["critical", "Critical"], ["high", "High"], ["normal", "Normal"], ["low", "Low"]];
const PRANK = { critical: 0, high: 1, normal: 2, low: 3 };
const AREAS = ["app", "site", "billing", "launch", "growth", "ops"];
const MS = /^Milestone:\s*(.+)$/m;
const milestone = d => ((d || "").match(MS) || [])[1] || "";
const stripMilestone = d => (d || "").replace(/^Milestone:.*(\n\n?|$)/, "");
const rmSort = list => [...list].sort((a, b) => (a.lane === b.lane ? 0 : a.lane === "now" ? -1 : b.lane === "now" ? 1 : 0) || milestone(a.detail).localeCompare(milestone(b.detail)) || PRANK[a.priority] - PRANK[b.priority] || String(a.created_at).localeCompare(String(b.created_at)));
function Roadmap() {
  const A = useA();
  const [view, setView] = useState(() => { try { return localStorage.getItem("ht-rm-view") || "milestones"; } catch (e) { return "milestones"; } });
  const st = useLoad(async () => { const r = await sb.from("roadmap_items").select("*").order("created_at"); if (r.error) throw r.error; return r.data; }, []);
  return <Screen st={st} retry={A.reload}>{items => {
    const openItems = items.filter(i => i.lane !== "done" && i.lane !== "declined");
    const groups = [...new Set(openItems.map(i => milestone(i.detail) || "No milestone"))].sort((a, b) => a === "No milestone" ? 1 : b === "No milestone" ? -1 : a.localeCompare(b));
    const open = it => A.overlay({ kind: "item", it });
    const row = i => <button key={i.id} className="li rm-row" onClick={() => open(i)}><Badge s={LANES[i.lane][2]}>{LANES[i.lane][1]}</Badge><div className="t"><b>{i.title}</b><small>{i.blocked_reason ? "Blocked: " + i.blocked_reason : ""}</small></div><span className="pill">{({ app: "App", site: "Site", billing: "Billing", launch: "Launch", growth: "Growth", ops: "Operations" }[i.area] || i.area)}</span></button>;
    return <>
      <PageHead title="Roadmap" purpose="Work top to bottom. Click an item to edit it." action={<div className="row"><button className="btn ghost sm" onClick={() => { const next = view === "board" ? "milestones" : "board"; try { localStorage.setItem("ht-rm-view", next); } catch (e) {} setView(next); }}>{view === "board" ? "Milestones" : "Board"}</button>{canEdit(A.me) ? <button className="btn" onClick={() => open({ lane: "next", area: "app", priority: "normal" })}>New item</button> : null}</div>} />
      {view === "board" ? <div className="board">{COLS.map(([k, l]) => { const list = rmSort(items.filter(i => i.lane === k)); return <div key={k} className="col"><h3><span>{l}</span><span>{list.length}</span></h3>{list.map(i => <button key={i.id} className="rm" onClick={() => open(i)}><b>{i.title}</b></button>)}{canEdit(A.me) ? <button className="addcard" onClick={() => open({ lane: k, area: "app", priority: "normal" })}>Add</button> : null}</div>; })}</div>
        : openItems.length ? <div className="rm-groups">{groups.map(g => <div key={g} className="card"><h2>{g}</h2><div className="list">{rmSort(openItems.filter(i => (milestone(i.detail) || "No milestone") === g)).map(row)}</div></div>)}</div> : <Empty>No open roadmap items. Add one when there is work to track.</Empty>}
    </>;
  }}</Screen>;
}
function ItemModal({ it, close }) {
  const A = useA(), f = useRef(null);
  const [lane, setLane] = useState(it.lane || "next");
  const save = async e => {
    e.preventDefault();
    const v = id => f.current.querySelector("#" + id);
    const ms = v("i-g").value.trim(), body = v("i-d").value.trim();
    const detail = [ms ? "Milestone: " + ms : "", body].filter(Boolean).join("\n\n") || null;
    const row = { title: v("i-t").value.trim(), detail, lane, area: v("i-a").value, priority: v("i-p").value, target_on: v("i-on").value || null, blocked_reason: v("i-b").value.trim() || null, declined_reason: lane === "declined" ? (v("i-x")?.value.trim() || null) : null, done_at: lane === "done" ? (it.done_at || new Date().toISOString()) : null, updated_at: new Date().toISOString() };
    const r = it.id ? await sb.from("roadmap_items").update(row).eq("id", it.id) : await sb.from("roadmap_items").insert(row);
    if (r.error) { A.toast(r.error.message); return; }
    close(); A.toast("Saved"); A.reload();
  };
  return <Scrim center close={close} label="Roadmap item"><form className="modal" ref={f} onSubmit={save}><h1>{it.id ? "Edit item" : "New item"}</h1>
    <div className="field"><label htmlFor="i-t">Title</label><input id="i-t" required defaultValue={it.title || ""} /></div>
    <div className="field"><label htmlFor="i-d">Details</label><textarea id="i-d" rows={4} defaultValue={stripMilestone(it.detail)} /></div>
    <div className="row"><div className="field" style={{ flex: 1 }}><label htmlFor="i-s">Lane</label><select id="i-s" value={lane} onChange={e => setLane(e.target.value)}>{COLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div className="field" style={{ flex: 1 }}><label htmlFor="i-a">Area</label><select id="i-a" defaultValue={it.area || "app"}>{AREAS.map(a => <option key={a}>{a}</option>)}</select></div>
      <div className="field" style={{ flex: 1 }}><label htmlFor="i-p">Priority</label><select id="i-p" defaultValue={it.priority || "normal"}>{PRIOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></div>
    <div className="row"><div className="field" style={{ flex: 2 }}><label htmlFor="i-g">Milestone</label><input id="i-g" defaultValue={milestone(it.detail)} /></div><div className="field" style={{ flex: 1 }}><label htmlFor="i-on">Target date</label><input id="i-on" type="date" defaultValue={it.target_on || ""} /></div></div>
    <div className="field"><label htmlFor="i-b">Blocked by</label><input id="i-b" defaultValue={it.blocked_reason || ""} /></div>
    {lane === "declined" ? <div className="field"><label htmlFor="i-x">Why declined</label><input id="i-x" defaultValue={it.declined_reason || ""} /></div> : null}
    <div className="between">{it.id && canEdit(A.me) ? <button type="button" className="btn danger sm" onClick={async () => { if (!confirm("Delete this item?")) return; await sb.from("roadmap_items").delete().eq("id", it.id); close(); A.reload(); }}>Delete</button> : <span />}<div className="row"><button type="button" className="btn ghost" data-x="">Cancel</button>{canEdit(A.me) ? <button className="btn">Save</button> : null}</div></div>
  </form></Scrim>;
}

function Sharing() {
  const A = useA();
  const st = useLoad(() => rpc("admin_ops"), []);
  return <Screen st={st} retry={A.reload}>{ops => <>
    <PageHead title="Sharing" purpose="Sitter links and calendar feeds. Tokens stay hidden." />
    <div className="grid two">
      <div className="card"><h2>Sitter links</h2><div className="list">{(ops.sitter_links || []).length ? ops.sitter_links.map((s, i) => <div key={i} className="li"><div className="t"><b>{s.name}</b><small>{s.active ? "Open until " + fmtDT(s.expires_at) : "Turned off"}</small></div>{s.active && canEdit(A.me) ? <button className="btn danger sm" onClick={() => A.confirm({ title: "Turn off sitter link", body: "Stop the sitter link for " + s.name + ".", reason: true, danger: true, onConfirm: async ({ reason }) => { try { await rpc("admin_revoke_sitter", { p_code: s.tribe_code, p_reason: reason }); A.toast("Sitter link turned off"); A.reload(); } catch (e) { A.toast(e.message); } } })}>Turn off</button> : null}</div>) : <div className="empty">No sitter links yet. They appear here when a family shares a sitter sheet.</div>}</div></div>
      <div className="card"><h2>Calendar feeds</h2><div className="list">{(ops.calendar_feeds || []).length ? ops.calendar_feeds.map((s, i) => <div key={i} className="li"><div className="t"><b>{s.name}</b><small>started {fmtD(s.created_at)}</small></div>{canEdit(A.me) ? <button className="btn danger sm" onClick={() => A.confirm({ title: "Turn off calendar feed", body: "Stop the calendar feed for " + s.name + ".", reason: true, danger: true, onConfirm: async ({ reason }) => { try { await rpc("admin_revoke_calendar", { p_code: s.tribe_code, p_reason: reason }); A.toast("Calendar feed turned off"); A.reload(); } catch (e) { A.toast(e.message); } } })}>Turn off</button> : null}</div>) : <div className="empty">No calendar feeds yet. They appear here when a family turns on a calendar feed.</div>}</div></div>
    </div>
  </>}</Screen>;
}

const PAGES = { overview: Overview, families: Families, people: People, sharing: Sharing, announcements: Announcements, billing: Billing, support: Support, communications: Communications, analytics: Analytics, health: Health, settings: Settings, audit: Audit, roadmap: Roadmap };
const OVERLAYS = { family: FamilyDrawer, person: PersonDrawer, billing: BillingDrawer, ticket: TicketDrawer, deletion: DeletionDrawer, item: ItemModal, newticket: NewTicketModal, saved: SavedRepliesModal };

export default function Admin() {
  const [phase, setPhase] = useState({ k: "loading" });
  const [me, setMe] = useState(null), [stats, setStats] = useState(null), [status, setStatus] = useState(null);
  const [view, setView] = useState("overview"), [tick, setTick] = useState(0);
  const [ov, setOv] = useState(null), [toasts, setToasts] = useState([]), [confirm, setConfirm] = useState(null);
  const [collapsed, setCollapsed] = useState(false), [navopen, setNavopen] = useState(false);
  const [q, setQ] = useState(""), [hits, setHits] = useState(null);
  const toast = useCallback(t => { const id = Math.random(); setToasts(x => [...x, { id, t }]); setTimeout(() => setToasts(x => x.filter(y => y.id !== id)), 2800); }, []);
  const go = useCallback((v, force) => {
    const next = resolveView(v);
    setView(next); history.replaceState(null, "", "#" + next); setOv(null); setNavopen(false);
    if (force) setTick(t => t + 1);
    document.title = pageTitle(next) + " · Hey Tribe Admin";
  }, []);
  const boot = useCallback(async () => {
    const { data } = await sb.auth.getSession();
    if (!data.session) return setPhase({ k: "login" });
    try {
      const w = await rpc("admin_whoami");
      if (!w.admin) return setPhase({ k: "denied", email: data.session.user.email });
      setMe(w); setStats(await rpc("admin_stats").catch(() => null));
      adminFetch(sb, "/api/admin/status").then(setStatus).catch(() => {});
      const h = location.hash.slice(1);
      const next = resolveView(h);
      if (h && HASH_ALIAS[h]) history.replaceState(null, "", "#" + next);
      setView(next);
      setPhase({ k: "ready" });
    } catch (x) { setPhase({ k: "error", msg: x.message || String(x) }); }
  }, []);
  useEffect(() => {
    const start = () => {
      const CFG = window.HEYTRIBE || {};
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey || CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce", storageKey: "ht-admin-auth" } });
      sb.auth.onAuthStateChange(ev => { if (ev === "PASSWORD_RECOVERY") setPhase({ k: "newpw" }); else if (ev === "SIGNED_OUT") { window.dispatchEvent(new Event("sal-hub:session-expired")); boot(); } else if (ev === "SIGNED_IN") boot(); });
      if (location.hash.startsWith("#sso=")) {
        const token_hash = decodeURIComponent(location.hash.slice(5));
        history.replaceState(null, "", location.pathname + location.search);
        sb.auth.verifyOtp({ token_hash, type: "magiclink" }).finally(() => boot());
      } else boot();
    };
    if (window.supabase && window.HEYTRIBE) start(); else addEventListener("load", start, { once: true });
  }, []);
  useEffect(() => {
    const onHash = () => { const v = location.hash.slice(1); if (me) { setView(resolveView(v)); setOv(null); } };
    addEventListener("hashchange", onHash); return () => removeEventListener("hashchange", onHash);
  }, [me]);
  useEffect(() => {
    const onKey = e => {
      if (e.key === "Escape") setNavopen(false);
      if (e.key === "/" && !/input|textarea|select/i.test(e.target.tagName)) { e.preventDefault(); document.getElementById("global-q")?.focus(); }
    };
    addEventListener("keydown", onKey); return () => removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    const nav = document.querySelector(".nav.on");
    const scroller = nav?.closest(".nav-scroll");
    if (!nav || !scroller) return;
    const item = nav.getBoundingClientRect();
    const box = scroller.getBoundingClientRect();
    if (item.top < box.top) scroller.scrollTop -= box.top - item.top;
    else if (item.bottom > box.bottom) scroller.scrollTop += item.bottom - box.bottom;
  }, [view, collapsed, navopen]);
  useEffect(() => {
    if (!q.trim() || q.trim().length < 2) { setHits(null); return; }
    const t = setTimeout(() => { rpc("admin_search", { p_q: q.trim() }).then(setHits).catch(() => setHits(null)); }, 200);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    if (phase.k !== "ready") return;
    window.dispatchEvent(new CustomEvent("sal-hub:route", { detail: { path: location.pathname + location.search + location.hash, title: document.title } }));
    window.dispatchEvent(new CustomEvent("sal-hub:badges", { detail: { openSupport: stats?.tickets_open || 0, recentErrors: stats?.errors_24h || 0 } }));
  }, [view, phase.k, stats]);

  const A = {
    me, view, tick, toast, go, setStats, confirm: setConfirm, reload: () => setTick(t => t + 1), overlay: setOv,
    refreshCounts: async () => { try { setStats(await rpc("admin_stats")); } catch (e) {} }
  };
  let body;
  if (phase.k === "loading") body = null;
  else if (phase.k === "login") body = <LoginView />;
  else if (phase.k === "newpw") body = <NewPasswordView done={boot} />;
  else if (phase.k === "denied") body = <DeniedView email={phase.email} />;
  else if (phase.k === "error") body = <div className="login"><div className="box card"><h1>Can't reach the database</h1><p className="sub">{phase.msg}</p><button className="btn ghost" onClick={() => location.reload()}>Try again</button></div></div>;
  else {
    const Page = PAGES[view] || Overview;
    const needs = needsCount(stats);
    body = <div className={"shell" + (collapsed ? " collapsed" : "") + (navopen ? " navopen" : "")}>
      <button className="nav-scrim" aria-label="Close menu" onClick={() => setNavopen(false)} />
      <aside className="side" aria-label="Admin">
        <div className="side-inner">
        <div className="brand"><AMark w={24} /><span className="ht-word">Hey Tribe</span><span className="tag">Admin</span><button className="btn ghost sm side-close" aria-label="Close menu" onClick={() => setNavopen(false)}>Close</button></div>
        <div className="nav-scroll">
        {NAV.map(g => <div key={g.group}><div className="nav-group">{g.group}</div>{g.items.map(([v, l, i]) => <button key={v} className={"nav " + (view === v ? "on" : "")} data-v={v} onClick={() => go(v, true)}><Ico n={i} /><span>{l}</span>{v === "support" && stats?.tickets_open ? <span className="n">{stats.tickets_open}</span> : null}{v === "health" && stats?.errors_24h ? <span className="n">{stats.errors_24h}</span> : null}</button>)}</div>)}
        </div>
        <div className="me">
          <div className="me-copy"><b>{me?.email || ""}</b><span>{ROLE_LABEL[me?.role] || me?.role || ""}</span></div>
          <div className="me-actions"><a href="https://www.heytribe.app/app/" target="_blank" rel="noopener">Open the app</a><button id="so" onClick={() => sb.auth.signOut()}>Sign out</button></div>
          <button className="btn ghost sm collapse-btn" onClick={() => setCollapsed(c => !c)}>{collapsed ? "Expand" : "Collapse"}</button>
        </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button className="btn ghost sm menu-btn" aria-label="Open menu" onClick={() => setNavopen(o => !o)}><Ico n="menu" /></button>
          <div className="crumb">{pageTitle(view)}</div>
          <div className="searchbox"><Ico n="search" s={16} /><input id="global-q" placeholder="Search people, families, tickets" value={q} onChange={e => setQ(e.target.value)} />
            {hits ? <div className="search-pop">{(hits.people || []).map(p => <button key={p.id} onClick={() => { A.overlay({ kind: "person", id: p.id }); setQ(""); setHits(null); }}>{p.email}</button>)}{(hits.families || []).map(f => <button key={f.code} onClick={async () => { const rows = await rpc("admin_tribes", { p_q: f.code, p_limit: 5, p_offset: 0 }); const t = rows.find(r => r.code === f.code); if (t) A.overlay({ kind: "family", t }); setQ(""); setHits(null); }}>{f.name} · {f.code}</button>)}{(hits.tickets || []).map(t => <button key={t.id} onClick={() => { A.overlay({ kind: "ticket", id: t.id }); setQ(""); setHits(null); }}>#{t.number} {t.subject}</button>)}</div> : null}
          </div>
          <span className={"env" + (status?.billing?.mode === "test" ? " test" : "")}>{status?.billing?.mode === "test" ? "Test mode" : status?.billing?.enabled ? "Live" : "Local"}</span>
          {needs ? <button className="needs" onClick={() => go(stats?.tickets_open ? "support" : "health")}>{needs} {needs === 1 ? "needs you" : "need you"}</button> : null}
        </header>
        <main className="main" id="main"><Page key={view} /></main>
      </div>
    </div>;
  }
  const O = ov && OVERLAYS[ov.kind];
  return <Ctx.Provider value={A}>
    <div id="root">{body}</div>
    {O ? <O key={ov.kind + (ov.id || ov.t?.code || ov.it?.id || ov.d?.id || "")} {...ov} close={() => setOv(null)} /> : null}
    {confirm ? <Confirm {...confirm} onCancel={() => setConfirm(null)} onConfirm={async payload => { const fn = confirm.onConfirm; setConfirm(null); await fn(payload); }} /> : null}
    {toasts.map(x => <div key={x.id} className="toast" role="status" aria-live="polite">{x.t}</div>)}
  </Ctx.Provider>;
}
