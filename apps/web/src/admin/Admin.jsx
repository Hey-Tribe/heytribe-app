"use client";
// The HeyTribe team dashboard (admin.heytribe.app and /admin): sign-in, then overview, traffic, families, people,
// billing, roadmap, support, errors, marketing, team and settings.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Mark } from "../tribe/ui.jsx";

/* ---------- helpers ---------- */
const fmtD = d => d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: new Date(d).getFullYear() === new Date().getFullYear() ? undefined : "numeric" }) : "—";
const ago = d => { if (!d) return "—"; const s = (Date.now() - new Date(d)) / 1000; if (s < 3600) return Math.max(1, Math.round(s / 60)) + "m ago"; if (s < 86400) return Math.round(s / 3600) + "h ago"; if (s < 86400 * 30) return Math.round(s / 86400) + "d ago"; return fmtD(d); };
const money = n => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PRICE = 4.99;
const ICON = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.3 0 4 1.5 4.6 4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', card: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>',
  map: '<path d="M9 4l6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>', inbox: '<path d="M4 13l2-8h12l2 8v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'
};
const Ico = ({ n, s = 18 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON[n] || "" }} />;
const AMark = ({ w }) => <Mark w={w} body="#5E8C7A" heart="#173029" />;
const VIEWS = [["overview", "Overview", "home"], ["traffic", "Traffic", "chart"], ["families", "Families", "users"], ["people", "People", "user"], ["billing", "Billing", "card"], ["roadmap", "Roadmap", "map"], ["support", "Support", "inbox"], ["errors", "Errors", "alert"], ["marketing", "Marketing", "chart"], ["team", "Team", "users"], ["settings", "Settings", "gear"]];
const STATUS_LABEL = { trialing: "Trial", active: "Paying", past_due: "Past due", canceled: "Canceled", comped: "Comped", free: "Free", none: "No plan", expired: "Trial ended" };
function planOf(t) { if (!t.status) return "none"; if (t.status === "trialing" && t.trial_ends_at && new Date(t.trial_ends_at) < new Date()) return "expired"; return t.status; }
const Badge = ({ s }) => <span className={"badge b-" + s}>{STATUS_LABEL[s] || s}</span>;
const Kpi = ({ l, v, d }) => <div className="card kpi"><div className="l">{l}</div><div className="v tab">{v}</div><div className="d">{d}</div></div>;

let sb = null;
async function rpc(name, args) { const r = await sb.rpc(name, args || {}); if (r.error) throw r.error; return r.data; }
let BILLING_ON = null;
async function billingOn() { if (BILLING_ON === null) { try { BILLING_ON = !!(await (await fetch("/api/billing", { cache: "no-store" })).json()).enabled; } catch (e) { BILLING_ON = false; } } return BILLING_ON; }

// What every screen can reach: the signed-in admin, counts for the side bar, navigation, toasts and overlays.
const Ctx = createContext(null);
const useA = () => useContext(Ctx);

// Load a screen's data; reload() runs it again. Errors show the "Couldn't load this page" card.
function useLoad(fn, deps) {
  const [st, setSt] = useState({ d: null, err: null, n: 0 });
  const A = useA();
  useEffect(() => { let live = true; setSt(s => ({ ...s, d: null, err: null })); fn().then(d => live && setSt(s => ({ ...s, d })), err => live && setSt(s => ({ ...s, err }))); return () => { live = false; }; }, [...deps, A.tick]);
  return st;
}
const Loading = () => <div className="empty">Loading…</div>;
const Failed = ({ err }) => <div className="card"><h2>Couldn't load this page</h2><p className="sub">{err.message || String(err)}</p></div>;
function Screen({ st, children }) { if (st.err) return <Failed err={st.err} />; if (!st.d) return <Loading />; return children(st.d); }
const useSearch = (initial = "") => { const [q, setQ] = useState(initial), [dq, setDq] = useState(initial), t = useRef(0); const on = v => { setQ(v); clearTimeout(t.current); t.current = setTimeout(() => setDq(v), 250); }; return [q, dq, on]; };

/* ---------- install as a phone / desktop app ---------- */
let INSTALL_EVT = null;
function InstallBlock() {
  const A = useA();
  if (typeof window === "undefined" || matchMedia("(display-mode: standalone)").matches || navigator.standalone) return null;
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  const steps = INSTALL_EVT ? <button type="button" className="btn ghost sm" id="inst" style={{ alignSelf: "flex-start" }} onClick={async () => { const ev = INSTALL_EVT; INSTALL_EVT = null; try { await ev.prompt(); await ev.userChoice; } catch (_) { } A.bump(); }}>Install HT Admin</button>
    : ios ? <>In <b>Safari</b>, tap <b>Share</b>, then <b>Add to Home Screen</b>.</>
    : android ? <>In <b>Chrome</b>, tap <b>⋮</b>, then <b>Install app</b>.</>
    : "In Chrome or Edge, click the install icon in the address bar. On your phone, open admin.heytribe.app and add it to your home screen.";
  return <div data-install="" className="sub" style={{ fontSize: 13, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}><b style={{ color: "var(--ink)" }}>Put the admin on your {ios || android ? "phone" : "device"}</b><span>{steps}</span></div>;
}

/* ---------- login ---------- */
function LoginView({ mode0, msg0 }) {
  const [mode, setMode] = useState(mode0 || "in"), [msg, setMsg] = useState(msg0 || ""), [err, setErr] = useState("");
  const em = useRef(null), pw = useRef(null);
  const sw = m => { setMode(m); setMsg(""); setErr(""); };
  const submit = async e => {
    e.preventDefault(); let email = em.current.value.trim(); if (mode === "in" && email.toLowerCase() === "admin") email = "admin@kopimore.com"; const p = pw.current?.value; setErr("");
    try {
      if (mode === "up") { const r = await sb.auth.signUp({ email, password: p, options: { emailRedirectTo: location.origin + "/" } }); if (r.error) throw r.error; if (!r.data.session) { setMode("in"); setMsg("Check your email for a confirmation link, then sign in."); } }
      else if (mode === "reset") { const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/" }); if (r.error) throw r.error; setMode("in"); setMsg("If that email has a login, a reset link is on its way."); }
      else { const r = await sb.auth.signInWithPassword({ email, password: p }); if (r.error) throw r.error; }
    } catch (x) { setErr(/invalid login/i.test(x.message || "") ? "That email and password don't match." : /not confirmed/i.test(x.message || "") ? "Confirm your email first, then sign in." : (x.message || "Something went wrong.")); }
  };
  const link = (m, t) => <button type="button" data-m={m} style={{ color: "var(--sage-ink)", fontWeight: 600 }} onClick={() => sw(m)}>{t}</button>;
  return <div className="login"><form className="box card" id="lf" style={{ padding: 28 }} onSubmit={submit} key={mode}>
    <div className="row" style={{ gap: 8, fontSize: 19 }}><AMark w={26} /><span className="ht-word">Hey Tribe</span><span className="pill" style={{ marginLeft: "auto" }}>Admin</span></div>
    <h1 style={{ fontSize: 28 }}>{mode === "up" ? "Create your admin login" : mode === "reset" ? "Reset your password" : "Sign in"}</h1>
    {msg ? <p className="sub" style={{ margin: 0 }}>{msg}</p> : null}
    <div className="field"><label htmlFor="em">{mode === "in" ? "Username or email" : "Email"}</label><input id="em" ref={em} type={mode === "in" ? "text" : "email"} autoComplete="username" autoCapitalize="none" spellCheck="false" required /></div>
    {mode !== "reset" ? <div className="field"><label htmlFor="pw">Password</label><input id="pw" ref={pw} type="password" minLength={8} autoComplete={mode === "up" ? "new-password" : "current-password"} required /></div> : null}
    <button className="btn" style={{ justifyContent: "center" }}>{mode === "up" ? "Create login" : mode === "reset" ? "Send reset link" : "Sign in"}</button>
    <p className="err" id="le">{err}</p>
    <div className="between" style={{ fontSize: 13.5 }}>
      {mode === "in" ? <>{link("reset", "Forgot password?")}{link("up", "First time? Create your login")}</> : link("in", "Back to sign in")}
    </div>
    <p className="sub" style={{ fontSize: 12.5, margin: 0 }}>Only approved admin emails can open this site.</p>
    <InstallBlock />
  </form></div>;
}
function NewPasswordView({ done }) {
  const [err, setErr] = useState(""), pw = useRef(null), A = useA();
  return <div className="login"><form className="box card" id="np" style={{ padding: 28 }} onSubmit={async e => { e.preventDefault(); const r = await sb.auth.updateUser({ password: pw.current.value }); if (r.error) setErr(r.error.message); else { A.toast("Password saved"); done(); } }}><h1 style={{ fontSize: 28 }}>Choose a new password</h1>
    <div className="field"><label htmlFor="pw">New password</label><input id="pw" ref={pw} type="password" minLength={8} autoComplete="new-password" required /></div>
    <button className="btn" style={{ justifyContent: "center" }}>Save</button><p className="err" id="le">{err}</p></form></div>;
}
const DeniedView = ({ email }) => <div className="login"><div className="box card" style={{ padding: 28 }}><h1 style={{ fontSize: 28 }}>No admin access</h1>
  <p className="sub">{email} isn't on the admin list. Sign in with an approved admin email.</p>
  <button className="btn ghost" id="so" style={{ alignSelf: "flex-start" }} onClick={() => sb.auth.signOut()}>Sign out</button></div></div>;

/* ---------- overlays: a drawer on the right, or a centered modal ---------- */
function Scrim({ center, close, children }) {
  return <div className={"scrim" + (center ? " center" : "")} onClick={e => { if (e.target === e.currentTarget || e.target.closest("[data-x]")) close(); }}>{children}</div>;
}

/* ---------- bar chart: one series, one hue, rounded tops on a shared baseline, hover tooltip per bar ---------- */
function BarChart({ rows, o, id }) {
  const [tip, setTip] = useState(null), box = useRef(null), svgRef = useRef(null);
  const K = o.key, W = 640, H = 200, P = { l: 34, r: 6, t: 8, b: 24 }, n = rows.length, max = Math.max(4, ...rows.map(r => Number(r[K])));
  const step = Math.ceil(max / 4), top = step * 4, bw = (W - P.l - P.r) / n, gap = 2, y = v => P.t + (H - P.t - P.b) * (1 - v / top);
  const g = [];
  for (let i = 0; i <= 4; i++) { const v = step * i, yy = y(v); g.push(<line key={"g" + i} x1={P.l} x2={W - P.r} y1={yy} y2={yy} stroke="#E1E6E1" strokeWidth="1" />, <text key={"gt" + i} x={P.l - 8} y={yy + 4} fontSize="11" fill="#98A1A6" textAnchor="end">{v}</text>); }
  rows.forEach((r, i) => {
    const v = Number(r[K]), x = P.l + i * bw + gap / 2, w = bw - gap, h = Math.max(0, y(0) - y(v));
    if (h > 0) { const rr = Math.min(4, w / 2, h); g.push(<path key={"b" + i} d={`M${x},${y(0)} V${y(v) + rr} Q${x},${y(v)} ${x + rr},${y(v)} H${x + w - rr} Q${x + w},${y(v)} ${x + w},${y(v) + rr} V${y(0)} Z`} fill="#5E8C7A" />); }
    g.push(<rect key={"h" + i} x={P.l + i * bw} y={P.t} width={bw} height={H - P.t - P.b} fill="transparent" data-i={i}
      onMouseEnter={e => { const b = e.currentTarget.getBoundingClientRect(), bx = box.current.getBoundingClientRect(); setTip({ r, left: b.left - bx.left + b.width / 2, top: y(Number(r[K])) / H * svgRef.current.getBoundingClientRect().height }); }}
      onMouseLeave={() => setTip(t => t && { ...t, hide: true })} />);
    if (i % Math.max(1, Math.round(n / 6)) === 0 || i === n - 1) g.push(<text key={"x" + i} x={x + w / 2} y={H - 6} fontSize="11" fill="#98A1A6" textAnchor="middle">{new Date(r.day + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</text>);
  });
  return <div className="chart" id={id} style={{ marginTop: 14 }} ref={box}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={o.aria} ref={svgRef}>{g}<line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke="#C9D3CC" /></svg>
    <div className="tip" style={tip ? { left: tip.left, top: tip.top, opacity: tip.hide ? 0 : 1 } : undefined}>{tip ? <><b>{new Date(tip.r.day + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</b> · {o.tip(tip.r)}</> : null}</div>
    <details style={{ marginTop: 8 }}><summary className="sub" style={{ cursor: "pointer", fontSize: 12.5 }}>Show as a table</summary><table className="tbl" style={{ marginTop: 6 }}><tbody><tr><th>Day</th>{o.head.map(h => <th key={h} className="num">{h}</th>)}</tr>{rows.slice().reverse().map(r => <tr key={r.day}><td>{fmtD(r.day + "T00:00:00")}</td>{o.cells(r).map((c, i) => <td key={i} className="num tab">{c}</td>)}</tr>)}</tbody></table></details>
  </div>;
}

/* ---------- overview ---------- */
function Overview() {
  const A = useA();
  const st = useLoad(async () => { const [s, daily, tribes, road] = await Promise.all([rpc("admin_stats"), rpc("admin_daily", { p_days: 30 }), rpc("admin_tribes", { p_q: "", p_limit: 200, p_offset: 0 }), sb.from("roadmap_items").select("*").in("lane", ["now", "next"]).order("lane", { ascending: false }).order("created_at").limit(40)]); A.setStats(s); return { s, daily, tribes, road }; }, []);
  return <Screen st={st}>{({ s, daily, tribes, road }) => {
    const mrr = s.active * PRICE;
    const soon = (tribes || []).filter(t => t.status === "trialing" && t.trial_ends_at && new Date(t.trial_ends_at) > new Date() && new Date(t.trial_ends_at) - new Date() < 3 * 864e5);
    return <>
      <div className="head"><div><h1>Overview</h1><p className="sub">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p></div><button className="btn ghost sm" id="rf" onClick={A.reload}>Refresh</button></div>
      {s.errors_24h ? <div className="banner"><span>⚠</span><div><b>{s.errors_24h} error report{s.errors_24h == 1 ? "" : "s"} in the last 24 hours.</b> <a href="#errors" data-goto="errors" onClick={e => { e.preventDefault(); A.go("errors"); }}>See what's breaking</a></div></div> : null}
      <div className="grid kpis">
        <Kpi l="Support" v={s.tickets_open ?? 0} d={s.tickets_open ? `need a reply · oldest ${s.tickets_oldest_hours < 24 ? s.tickets_oldest_hours + "h" : Math.round(s.tickets_oldest_hours / 24) + "d"}` : "all caught up"} />
        <Kpi l="Visitors" v={s.visitors_7d ?? 0} d="on the website and app, 7 days" />
        <Kpi l="Sign-ups" v={s.users_total} d={`${s.users_7d} this week · ${s.users_today} today`} />
        <Kpi l="Families" v={s.tribes_total} d={`${s.tribes_7d} new this week`} />
        <Kpi l="Active families" v={s.tribes_active} d="changed something in 7 days" />
        <Kpi l="On trial" v={s.trialing} d={`${s.trial_expired} trials ended`} />
        <Kpi l="Paying" v={s.active} d={`${s.comped} comped · ${s.past_due} past due`} />
        <Kpi l="MRR" v={money(mrr)} d={`${s.active} × ${money(PRICE)}`} />
      </div>
      <div className="grid two">
        <div className="card"><div className="between"><h2>Sign-ups, last 30 days</h2><span className="sub tab" style={{ margin: 0 }}>{daily.reduce((a, d) => a + Number(d.signups), 0)} total</span></div><BarChart id="ch" rows={daily} o={{ key: "signups", aria: "Daily sign-ups for the last 30 days", tip: r => `${r.signups} sign-up${r.signups == 1 ? "" : "s"} · ${r.tribes} famil${r.tribes == 1 ? "y" : "ies"}`, head: ["Sign-ups", "New families"], cells: r => [r.signups, r.tribes] }} /></div>
        <div className="card"><div className="between"><h2>Launch checklist</h2><button className="btn ghost sm" data-goto="roadmap" onClick={() => A.go("roadmap")}>Roadmap</button></div>
          <div className="list" style={{ marginTop: 6 }}>{(road.data || []).length ? rmSort(road.data).slice(0, 8).map(r => <div key={r.id} className="li"><span className={"badge b-" + LANES[r.lane][2]}>{LANES[r.lane][1]}</span><div className="t"><b>{r.title}</b><small>{milestone(r.detail)}</small></div></div>) : <div className="empty">All done.</div>}</div></div>
      </div>
      <div className="grid two">
        <div className="card"><h2>Newest families</h2><div className="list" style={{ marginTop: 6 }}>{(tribes || []).length ? tribes.slice(0, 6).map(t => <div key={t.code} className="li"><div className="t"><b>{t.name}</b><small>{t.owner_email || ""} · {t.people} people · {ago(t.created_at)}</small></div><Badge s={planOf(t)} /></div>) : <div className="empty">No families yet.</div>}</div></div>
        <div className="card"><h2>Trials ending in 3 days</h2><div className="list" style={{ marginTop: 6 }}>{soon.length ? soon.map(t => <div key={t.code} className="li"><div className="t"><b>{t.name}</b><small>ends {fmtD(t.trial_ends_at)}</small></div><button className="btn ghost sm" data-ext={t.code} onClick={async () => { await rpc("admin_set_subscription", { p_code: t.code, p_status: "trialing", p_trial_days: 7, p_note: null }); A.toast("Trial extended 7 days"); A.reload(); }}>+7 days</button></div>) : <div className="empty">None right now.</div>}</div></div>
      </div>
    </>;
  }}</Screen>;
}

/* ---------- families ---------- */
function FamilyTable({ rows, open }) {
  return <><div className="tblwrap"><table className="tbl"><thead><tr><th>Family</th><th>Owner</th><th className="num">People</th><th className="num">Logins</th><th className="num">Items</th><th>Last active</th><th>Plan</th><th>Started</th></tr></thead><tbody>
    {rows.map(t => <tr key={t.code} className="click" data-code={t.code} onClick={() => open(t)}><td><b style={{ fontWeight: 600 }}>{t.name}</b><br /><span className="pill tab">{t.code}</span></td><td>{t.owner_email || "—"}</td><td className="num tab">{t.people}</td><td className="num tab">{t.logins}</td><td className="num tab">{t.items}</td><td>{ago(t.last_active)}</td><td><Badge s={planOf(t)} /></td><td>{fmtD(t.created_at)}</td></tr>)}</tbody></table></div><p className="sub">{rows[0].total} families</p></>;
}
function Families() {
  const A = useA(), [q, dq, setQ] = useSearch();
  const st = useLoad(() => rpc("admin_tribes", { p_q: dq.trim(), p_limit: 200, p_offset: 0 }), [dq]);
  return <>
    <div className="head"><div><h1>Families</h1><p className="sub">Every tribe, with its people, activity and plan. Family content stays private: you see counts, not what they wrote.</p></div><input className="search" id="q" placeholder="Search by name or code" value={q} onChange={e => setQ(e.target.value)} /></div>
    <div id="ft"><Screen st={st}>{rows => rows.length ? <FamilyTable rows={rows} open={t => A.overlay({ kind: "family", t })} /> : <div className="card empty">No families yet. They'll show up here as people start tribes.</div>}</Screen></div>
  </>;
}
const LBL = { members: "People", events: "Plans", chores: "Chores", items: "List items", meals: "Dinners", notes: "Notes", routines: "Routines", meds: "Medicines", health: "Health records", contacts: "Contacts", school: "School items", home: "Bills & upkeep", docs: "Documents", trips: "Trips", countdowns: "Countdowns", baby: "Baby log days", poll: "Polls", info: "Sitter info" };
function FamilyDrawer({ t, close }) {
  const A = useA(), [d, setD] = useState(null), [busy, setBusy] = useState("");
  useEffect(() => { rpc("admin_tribe_detail", { p_code: t.code }).then(setD, e => { A.toast(e.message); close(); }); }, [t.code]);
  if (!d) return null;
  const set = async (s, days) => { setBusy(s); await rpc("admin_set_subscription", { p_code: t.code, p_status: s, p_trial_days: days ? 7 : null, p_note: null }); A.toast("Plan updated"); close(); A.reload(); };
  const B = ({ s, days, cls, children }) => <button className={"btn " + (cls ? cls + " " : "") + "sm"} data-s={s} disabled={busy === s} onClick={() => set(s, days)}>{children}</button>;
  return <Scrim close={close}><div className="drawer">
    <div className="between"><div><h1 style={{ fontSize: 28 }}>{t.name}</h1><p className="sub">Code {t.code} · started {fmtD(t.created_at)}</p></div><button className="btn ghost sm" data-x="">Close</button></div>
    <dl className="dl"><dt>Owner</dt><dd>{t.owner_email || "—"}</dd><dt>Plan</dt><dd><Badge s={planOf(t)} /></dd><dt>Trial ends</dt><dd>{fmtD(t.trial_ends_at)}</dd><dt>Last active</dt><dd>{ago(t.last_active)}</dd></dl>
    <div><h2 style={{ fontSize: 18, marginBottom: 8 }}>What they use</h2><div className="counts">{Object.entries(d.counts).length ? Object.entries(d.counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k}><b className="tab">{v}</b><small>{LBL[k] || k}</small></div>) : <div><small>Nothing yet</small></div>}</div></div>
    <div><h2 style={{ fontSize: 18, marginBottom: 8 }}>Logins</h2><div className="list">{d.logins.length ? d.logins.map((l, i) => <div key={i} className="li"><div className="t"><b>{l.email}</b><small>joined {fmtD(l.joined)}</small></div></div>) : <div className="sub">No logins</div>}</div></div>
    <div className="card" style={{ background: "var(--bg)" }}><h2 style={{ fontSize: 18 }}>Plan</h2><p className="sub">Change a family's plan by hand: extend a trial, give Premium for free, or fix a status. Paying status from Stripe updates on its own.</p>
      <div className="row" style={{ flexWrap: "wrap", marginTop: 10 }}>
        <B s="trialing" days>Extend trial 7 days</B>
        <B s="comped" cls="ghost">Comp Premium</B>
        <B s="active" cls="ghost">Mark paying</B>
        <B s="free" cls="ghost">Move to Free</B>
        <B s="canceled" cls="danger">Canceled</B>
      </div></div>
  </div></Scrim>;
}

/* ---------- people ---------- */
function People() {
  const A = useA(), [q, dq, setQ] = useSearch(), [busyId, setBusyId] = useState(null), [rev, setRev] = useState(0);
  const st = useLoad(async () => {
    const [users, deletions] = await Promise.all([
      rpc("admin_users", { p_q: dq.trim(), p_limit: 200, p_offset: 0 }),
      rpc("admin_deletion_requests").catch(() => [])
    ]);
    return { users, deletions: (deletions || []).filter(d => !d.done_at) };
  }, [dq, rev]);
  const eraseNow = async d => {
    if (!window.confirm(`Permanently erase ${d.kind === "account" ? "account " + (d.email || "#" + d.id) : "family " + (d.tribes || []).join(", ")} now? This cannot be undone.`)) return;
    setBusyId(d.id);
    try {
      await rpc("admin_purge_deletion", { p_id: d.id });
      A.toast("Permanently erased");
      setRev(r => r + 1);
    } catch (e) {
      A.toast(e.message || "Could not erase");
    } finally {
      setBusyId(null);
    }
  };
  return <>
    <div className="head"><div><h1>People</h1><p className="sub">Everyone who has made a HeyTribe login.</p></div><input className="search" id="q" placeholder="Search by email" value={q} onChange={e => setQ(e.target.value)} /></div>
    <div id="pt"><Screen st={st}>{({ users, deletions }) => <>
      {deletions.length ? <div className="card" style={{ marginBottom: 16 }}><h2 style={{ fontSize: 18, marginBottom: 4 }}>Pending deletions</h2><p className="sub" style={{ marginBottom: 10 }}>Automatically erased 30 days after the request, or erase immediately below.</p><div className="tblwrap"><table className="tbl"><thead><tr><th>Email</th><th>Type</th><th>Families</th><th>Requested</th><th>Auto-erase</th><th></th></tr></thead><tbody>
        {deletions.map(d => <tr key={d.id}><td>{d.email || "Removed"}</td><td><span className="pill">{d.kind}</span></td><td>{(d.tribes || []).join(", ") || "None"}</td><td>{fmtD(d.requested_at)}</td><td>{fmtD(d.purge_after)}</td><td><button className="btn ghost sm" disabled={busyId === d.id} onClick={() => eraseNow(d)}>{busyId === d.id ? "Erasing..." : "Erase now"}</button></td></tr>)}
      </tbody></table></div></div> : null}
      {users.length ? <><div className="tblwrap"><table className="tbl"><thead><tr><th>Email</th><th>Families</th><th>Signed up</th><th>Last sign-in</th><th>Email</th></tr></thead><tbody>
        {users.map((u, i) => <tr key={i}><td>{u.email}</td><td>{(u.tribes || []).length ? u.tribes.map((t, j) => <span key={j}>{j ? " " : ""}<span className="pill">{t.name}</span></span>) : <span className="sub">none yet</span>}</td><td>{fmtD(u.created_at)}</td><td>{ago(u.last_sign_in_at)}</td><td>{u.confirmed ? <span className="badge b-active">Confirmed</span> : <span className="badge b-past_due">Unconfirmed</span>}</td></tr>)}</tbody></table></div><p className="sub">{users[0].total} people</p></> : <div className="card empty">{q.trim() ? "No people match your search." : "No sign-ups yet."}</div>}
    </>}</Screen></div>
  </>;
}

/* ---------- billing ---------- */
function Billing() {
  const A = useA();
  const st = useLoad(async () => { const [s, rows, on] = await Promise.all([rpc("admin_stats"), rpc("admin_tribes", { p_q: "", p_limit: 200, p_offset: 0 }), billingOn()]); return { s, rows, on }; }, []);
  return <Screen st={st}>{({ s, rows, on }) => <>
    <div className="head"><div><h1>Billing</h1><p className="sub">Premium is {money(PRICE)} a month per family after a 14-day trial.</p></div></div>
    {on ? <div className="banner ok"><span>✓</span><div><b>Stripe is connected.</b> Families can upgrade from the app, and Free-plan limits apply once a trial ends. Payments, cancellations and failed cards update here on their own. <a href="https://dashboard.stripe.com" target="_blank" rel="noopener">Open Stripe</a></div></div>
      : <div className="banner"><span>⚠</span><div><b>Stripe isn't connected yet.</b> Everything is built and waiting. New families get a 14-day trial, nobody is charged, and no limits apply until checkout is switched on. To switch it on, add the Stripe keys in Vercel (see Settings).</div></div>}
    <div className="grid kpis">
      <Kpi l="MRR" v={money(s.active * PRICE)} d="from paying families" />
      <Kpi l="Paying" v={s.active} d={`${s.past_due} past due`} />
      <Kpi l="On trial" v={s.trialing} d={`${s.trial_expired} trials ended`} />
      <Kpi l="Comped" v={s.comped} d="free Premium" />
      <Kpi l="Canceled" v={s.canceled} d="" />
    </div>
    <div style={{ marginTop: 16 }}>{rows.length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>Family</th><th>Plan</th><th>Trial ends</th><th>Renews</th><th>Owner</th></tr></thead><tbody>
      {rows.map(t => <tr key={t.code} className="click" data-code={t.code} onClick={() => A.overlay({ kind: "family", t })}><td><b style={{ fontWeight: 600 }}>{t.name}</b></td><td><Badge s={planOf(t)} /></td><td>{fmtD(t.trial_ends_at)}</td><td>{fmtD(t.current_period_end)}</td><td>{t.owner_email || ""}</td></tr>)}</tbody></table></div> : <div className="card empty">No families yet.</div>}</div>
  </>}</Screen>;
}

/* ---------- roadmap ---------- */
// Squared Away Labs roadmap format: lane (now, next, later, done, declined), priority (critical, high, normal, low),
// title, detail, area, target_on, blocked_reason, declined_reason, done_at. A milestone is the first line of detail
// ("Milestone: 2 · Web launch").
const LANES = { now: ["now", "Now", "replied"], next: ["next", "Next", "new"], later: ["later", "Later", "none"], done: ["done", "Done", "done"], declined: ["declined", "Declined", "none"] };
const COLS = Object.values(LANES).map(([k, l]) => [k, l]);
const PRIOS = [["critical", "Critical"], ["high", "High"], ["normal", "Normal"], ["low", "Low"]];
const PRANK = { critical: 0, high: 1, normal: 2, low: 3 };
const AREAS = ["app", "site", "billing", "launch", "growth", "ops"];
const MS = /^Milestone:\s*(.+)$/m;
const milestone = d => ((d || "").match(MS) || [])[1] || "";
const stripMilestone = d => (d || "").replace(/^Milestone:.*(\n\n?|$)/, "");
const rmSort = list => [...list].sort((a, b) => (a.lane === b.lane ? 0 : a.lane === "now" ? -1 : b.lane === "now" ? 1 : 0) || milestone(a.detail).localeCompare(milestone(b.detail)) || PRANK[a.priority] - PRANK[b.priority] || String(a.created_at).localeCompare(String(b.created_at)));
const DOTS = { critical: 3, high: 3, normal: 2, low: 1 };
const Prio = ({ p }) => <span className={"prio" + (p === "critical" ? " crit" : "")} title={"Priority: " + p}>{[1, 2, 3].map(n => <i key={n} className={n <= (DOTS[p] || 2) ? "on" : ""}></i>)}</span>;
function Roadmap() {
  const A = useA();
  const [view, setView] = useState(() => { try { return localStorage.getItem("ht-rm-view") || "milestones"; } catch (e) { return "milestones"; } });
  const st = useLoad(async () => { const r = await sb.from("roadmap_items").select("*").order("created_at"); if (r.error) throw r.error; return r.data; }, []);
  return <Screen st={st}>{items => {
    const owner = d => ((stripMilestone(d)).match(/^Owner:\s*([^.]+)\./) || [])[1] || "";
    const openItems = items.filter(i => i.lane !== "done" && i.lane !== "declined");
    const groups = [...new Set(openItems.map(i => milestone(i.detail) || "No milestone"))].sort((a, b) => a === "No milestone" ? 1 : b === "No milestone" ? -1 : a.localeCompare(b));
    const open = it => A.overlay({ kind: "item", it });
    const row = i => <button key={i.id} className="li rm-row" data-id={i.id} onClick={() => open(i)}><span className={"badge b-" + LANES[i.lane][2]}>{LANES[i.lane][1]}</span><div className="t"><b>{i.title}</b><small>{i.blocked_reason ? "Blocked: " + i.blocked_reason : owner(i.detail)}</small></div><span className="pill">{i.area}</span><Prio p={i.priority} /></button>;
    const done = rmSort(items.filter(i => i.lane === "done"));
    const declined = items.filter(i => i.lane === "declined");
    const next = view === "board" ? "milestones" : "board";
    return <>
      <div className="head"><div><h1>Roadmap</h1><p className="sub">Work top to bottom: each milestone needs the ones above it. Click an item to edit it.</p></div><div className="row" style={{ gap: 8 }}><button className="btn ghost sm" data-view={next} onClick={() => { try { localStorage.setItem("ht-rm-view", next); } catch (e) { } setView(next); }}>{view === "board" ? "Milestones" : "Board"}</button><button className="btn" data-new="next" onClick={() => open({ lane: "next", area: "app", priority: "normal" })}>+ New item</button></div></div>
      {view === "board" ? null : <div className="rm-groups">{groups.map(g => { const list = rmSort(openItems.filter(i => (milestone(i.detail) || "No milestone") === g));
        return <div key={g} className="card rm-group"><div className="between"><h2>{g}</h2><span className="sub">{list.length} to do</span></div><div className="list">{list.map(row)}</div></div>; })}
        <details className="card rm-group"><summary><b>Done</b> <span className="sub">{done.length}</span></summary><div className="list">{done.map(row)}</div></details>
        {declined.length ? <details className="card rm-group"><summary><b>Declined</b> <span className="sub">{declined.length}</span></summary><div className="list">{declined.map(row)}</div></details> : null}</div>}
      <div className="board" hidden={view !== "board"}>{COLS.map(([k, l]) => { const list = rmSort(items.filter(i => i.lane === k)); return <div key={k} className="col"><h3><span>{l}</span><span className="tab">{list.length}</span></h3>
        {list.map(i => <button key={i.id} className="rm" data-id={i.id} onClick={() => open(i)}><b>{i.title}</b><span className="meta"><span className="pill">{i.area}</span><Prio p={i.priority} />{milestone(i.detail) ? <span>{milestone(i.detail)}</span> : null}{i.target_on ? <span>· {fmtD(i.target_on + "T00:00:00")}</span> : null}</span></button>)}
        <button className="addcard" data-new={k} onClick={() => open({ lane: k, area: "app", priority: "normal" })}>+ Add</button></div>; })}</div>
    </>;
  }}</Screen>;
}
function ItemModal({ it, close }) {
  const A = useA(), f = useRef(null);
  const [lane, setLane] = useState(it.lane || "next");
  const v = id => f.current.querySelector("#" + id);
  const save = async e => {
    e.preventDefault();
    const ms = v("i-g").value.trim(), body = v("i-d").value.trim();
    const detail = [ms ? "Milestone: " + ms : "", body].filter(Boolean).join("\n\n") || null;
    const row = { title: v("i-t").value.trim(), detail, lane, area: v("i-a").value, priority: v("i-p").value,
      target_on: v("i-on").value || null, blocked_reason: v("i-b").value.trim() || null,
      declined_reason: lane === "declined" ? (v("i-x").value.trim() || null) : null,
      done_at: lane === "done" ? (it.done_at || new Date().toISOString()) : null, updated_at: new Date().toISOString() };
    const r = it.id ? await sb.from("roadmap_items").update(row).eq("id", it.id) : await sb.from("roadmap_items").insert(row);
    if (r.error) { A.toast(r.error.message); return; }
    close(); A.toast("Saved"); A.reload();
  };
  const del = async () => { if (!confirm("Delete this item?")) return; const r = await sb.from("roadmap_items").delete().eq("id", it.id); if (r.error) A.toast(r.error.message); else { close(); A.reload(); } };
  return <Scrim center close={close}><form className="modal" id="im" ref={f} onSubmit={save}><h1 style={{ fontSize: 26 }}>{it.id ? "Edit item" : "New item"}</h1>
    <div className="field"><label htmlFor="i-t">Title</label><input id="i-t" maxLength={140} required defaultValue={it.title || ""} autoFocus /></div>
    <div className="field"><label htmlFor="i-d">Details</label><textarea id="i-d" rows={4} maxLength={4000} defaultValue={stripMilestone(it.detail)}></textarea></div>
    <div className="row" style={{ alignItems: "flex-start" }}>
      <div className="field" style={{ flex: 1 }}><label htmlFor="i-s">Lane</label><select id="i-s" value={lane} onChange={e => setLane(e.target.value)}>{COLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div className="field" style={{ flex: 1 }}><label htmlFor="i-a">Area</label><select id="i-a" defaultValue={it.area || "app"}>{AREAS.map(a => <option key={a}>{a}</option>)}</select></div>
      <div className="field" style={{ flex: 1 }}><label htmlFor="i-p">Priority</label><select id="i-p" defaultValue={it.priority || "normal"}>{PRIOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
    </div>
    <div className="row" style={{ alignItems: "flex-start" }}>
      <div className="field" style={{ flex: 2 }}><label htmlFor="i-g">Milestone</label><input id="i-g" maxLength={40} placeholder="2 · Web launch" defaultValue={milestone(it.detail)} /></div>
      <div className="field" style={{ flex: 1 }}><label htmlFor="i-on">Target date</label><input id="i-on" type="date" defaultValue={it.target_on || ""} /></div>
    </div>
    <div className="field"><label htmlFor="i-b">Blocked by</label><input id="i-b" maxLength={300} placeholder="Leave empty if nothing is in the way" defaultValue={it.blocked_reason || ""} /></div>
    {lane === "declined" ? <div className="field"><label htmlFor="i-x">Why declined</label><input id="i-x" maxLength={300} defaultValue={it.declined_reason || ""} /></div> : null}
    <div className="between" style={{ marginTop: 6 }}>{it.id ? <button type="button" className="btn danger sm" id="i-del" onClick={del}>Delete</button> : <span></span>}<div className="row"><button type="button" className="btn ghost" data-x="">Cancel</button><button className="btn">Save</button></div></div>
  </form></Scrim>;
}

/* ---------- inbox (website contact form) ---------- */
function Inbox() {
  const A = useA(), [f, setF] = useState("new");
  const st = useLoad(async () => { let q = sb.from("site_submissions").select("*").order("created_at", { ascending: false }).limit(200); if (f !== "all") q = q.eq("status", f); const r = await q; if (r.error) throw r.error; return r.data; }, [f]);
  const setS = async (id, s) => { const u = await sb.from("site_submissions").update({ status: s }).eq("id", id); if (u.error) A.toast(u.error.message); else { A.setStats(await rpc("admin_stats")); A.reload(); } };
  return <Screen st={st}>{data => <>
    <div className="head"><div><h1>Inbox</h1><p className="sub">Messages from the website's contact form.</p></div>
      <div className="row">{[["new", "New"], ["replied", "Replied"], ["done", "Done"], ["all", "All"]].map(([k, l]) => <button key={k} className={"btn " + (f === k ? "" : "ghost") + " sm"} data-f={k} onClick={() => setF(k)}>{l}</button>)}</div></div>
    {data.length ? <div className="grid">{data.map(x => <div key={x.id} className="card"><div className="between" style={{ alignItems: "flex-start", flexWrap: "wrap" }}><div><b style={{ fontWeight: 600 }}>{x.name || x.email}</b> <span className="sub">{x.name ? x.email : ""}</span><br /><span className="sub" style={{ fontSize: 13 }}>{x.kind}{x.topic ? " · " + x.topic : ""} · {ago(x.created_at)}</span></div><Badge s={x.status} /></div>
      {x.message ? <div className="msg-body" style={{ marginTop: 10 }}>{x.message}</div> : null}
      <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}><a className="btn sm" href={`mailto:${x.email}?subject=${encodeURIComponent("Re: your message to HeyTribe")}`} data-rep={x.id} onClick={() => setTimeout(() => setS(x.id, "replied"), 400)}>Reply by email</a>
        {["new", "replied", "done"].filter(s => s !== x.status).map(s => <button key={s} className="btn ghost sm" data-set={x.id} data-s={s} onClick={() => setS(x.id, s)}>Mark {s}</button>)}</div></div>)}</div> : <div className="card empty">Nothing here.</div>}
  </>}</Screen>;
}

/* ---------- settings ---------- */
function Settings() {
  const A = useA(), an = useRef(null), avf = useRef(null);
  const st = useLoad(async () => { const [av, a, ann, dr] = await Promise.all([sb.from("app_versions").select("*").order("platform"), sb.from("admin_emails").select("*").order("added_at"), sb.from("announcements").select("*").order("created_at", { ascending: false }).limit(20), sb.from("deletion_requests").select("*").order("requested_at", { ascending: false }).limit(50)]); return { av, a, ann, dr }; }, []);
  const post = async e => { e.preventDefault(); const f = an.current; const r = await sb.from("announcements").insert({ title: f.querySelector("#an-t").value.trim(), body: f.querySelector("#an-b").value.trim() || null, link: f.querySelector("#an-l").value.trim() || null }); if (r.error) return A.toast(r.error.message); A.toast("Posted"); A.reload(); };
  const saveAv = async e => { e.preventDefault(); for (const inp of avf.current.querySelectorAll("[data-av]")) { const r = await sb.from("app_versions").update({ min_version: inp.value.trim(), updated_at: new Date().toISOString() }).eq("platform", inp.dataset.av); if (r.error) { A.toast(r.error.message); return; } } A.toast("Saved"); };
  const L = ({ t, href, label }) => <div className="li"><div className="t"><b>{t}</b><small><a href={href} target="_blank" rel="noopener">{label}</a></small></div></div>;
  return <Screen st={st}>{({ av, a, ann, dr }) => <>
    <div className="head"><div><h1>Settings</h1><p className="sub">Who can open this admin site, and where things live.</p></div></div>
    <div className="grid two" style={{ marginTop: 0 }}>
      <div className="card"><h2>Admins</h2><div className="list" style={{ marginTop: 6 }}>{(a.data || []).map(x => <div key={x.email} className="li"><div className="t"><b>{x.email}</b><small>{x.user_id ? "login linked" : "not signed in yet"}</small></div></div>)}</div>
        <p className="sub" style={{ fontSize: 13 }}>Add people, set their role and see the audit log on the <a href="#team" data-goto="team" onClick={e => { e.preventDefault(); A.go("team"); }}>Team</a> page.</p></div>
      <div className="card"><h2>Links</h2><div className="list" style={{ marginTop: 6 }}>
        <L t="Website" href="https://www.heytribe.app" label="www.heytribe.app" />
        <L t="App" href="https://www.heytribe.app/app/" label="www.heytribe.app/app" />
        <L t="Database and logins" href="https://supabase.com/dashboard/project/ayafbypcbsfmqckuwqom" label="Supabase project" />
        <L t="Hosting" href="https://vercel.com/hey-tribe/heytribe" label="Vercel project" />
        <L t="Payments" href="https://dashboard.stripe.com" label="Stripe dashboard" />
        <L t="Code" href="https://github.com/Hey-Tribe/heytribe-app" label="GitHub: Hey-Tribe/heytribe-app" />
      </div><div style={{ marginTop: 12 }}><InstallBlock /></div></div>
    </div>
    <div className="grid two">
      <div className="card"><div className="between"><h2>Announcements</h2></div><p className="sub" style={{ fontSize: 13, marginTop: 4 }}>A short note at the top of everyone's Today screen. Families can dismiss it.</p>
        <form id="anf" ref={an} onSubmit={post} style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}><input id="an-t" className="search" maxLength={120} placeholder="Title, e.g. New: phone reminders" required style={{ width: "100%" }} /><textarea id="an-b" rows={2} maxLength={600} placeholder="One or two sentences (optional)" style={{ border: "1.5px solid var(--line)", borderRadius: 12, padding: "10px 12px", font: "inherit" }}></textarea><input id="an-l" className="search" maxLength={300} placeholder="Link (optional)" style={{ width: "100%" }} /><button className="btn sm" style={{ alignSelf: "flex-start" }}>Post announcement</button></form>
        <div className="list" style={{ marginTop: 10 }}>{(ann.data || []).length ? ann.data.map(x => <div key={x.id} className="li"><div className="t"><b>{x.title}</b><small>{x.body || ""} · {fmtD(x.created_at)}</small></div><button className={"btn " + (x.active ? "ghost" : "") + " sm"} data-an={x.id} onClick={async () => { await sb.from("announcements").update({ active: !x.active }).eq("id", x.id); A.reload(); }}>{x.active ? "Hide" : "Show again"}</button></div>) : <div className="sub">None yet.</div>}</div></div>
      <div className="card"><h2>Deletion requests</h2><p className="sub" style={{ fontSize: 13, marginTop: 4 }}>People who deleted their account or family in the app. They lost access right away. The daily cleanup erases these accounts and families after 30 days, or you can erase a request immediately. Check any request that remains after 30 days.</p>
        <div className="list" style={{ marginTop: 6 }}>{(dr.data || []).length ? dr.data.map(x => <div key={x.id} className="li"><div className="t"><b>{x.email || x.user_id}</b><small>{x.kind === "family" ? "Closed a family" : "Deleted their account"}{x.apple_revoked_at ? " · Apple sign-in revoked" : x.apple_revoke_error ? " · Apple revoke waiting: " + x.apple_revoke_error : ""}{x.tribes && x.tribes.length ? " · families " + x.tribes.join(", ") : ""} · {fmtD(x.requested_at)}</small></div>{x.done_at ? <span className="badge b-done">Done</span> : <button className="btn ghost sm" data-dr={x.id} onClick={async () => { await sb.from("deletion_requests").update({ done_at: new Date().toISOString() }).eq("id", x.id); A.toast("Marked done"); A.reload(); }}>Mark done</button>}</div>) : <div className="sub">None.</div>}</div>
        <a className="btn ghost sm" href="https://supabase.com/dashboard/project/ayafbypcbsfmqckuwqom/auth/users" target="_blank" rel="noopener" style={{ marginTop: 10 }}>Open Supabase users</a></div>
    </div>
    {av.error ? null : <div className="card" style={{ marginTop: 16 }}><h2>Phone app minimum version</h2><p className="sub" style={{ fontSize: 13, marginTop: 4 }}>Phone apps older than this show an "update the app" screen at launch. Use it only after the newer version is live in the store. 0.0.0 turns it off.</p>
      <form id="avf" ref={avf} onSubmit={saveAv} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginTop: 10 }}>{(av.data || []).map(x => <label key={x.platform} style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>{x.platform === "ios" ? "iPhone" : "Android"}<input className="search" data-av={x.platform} defaultValue={x.min_version} pattern="[0-9]{1,3}(\.[0-9]{1,3}){0,2}" required style={{ width: 120 }} /></label>)}<button className="btn sm">Save</button></form></div>}
    <div className="card" style={{ marginTop: 16 }}><h2>Switching on payments</h2><ol className="sub" style={{ margin: "8px 0 0", paddingLeft: 20, lineHeight: 1.7 }}>
      <li>In Stripe, create a product “HeyTribe Premium” with a $4.99 monthly price. Copy the price id (price_…).</li>
      <li>In Stripe → Developers → Webhooks, add <b>https://www.heytribe.app/api/stripe-webhook</b> with the events checkout.session.completed and customer.subscription.created, .updated and .deleted. Copy the signing secret (whsec_…).</li>
      <li>In Vercel → heytribe → Settings → Environment Variables, add STRIPE_SECRET_KEY, STRIPE_PRICE_ID and STRIPE_WEBHOOK_SECRET, then redeploy.</li>
      <li>In Stripe → Settings → Billing → Customer portal, turn on cancel and update payment method.</li></ol></div>
  </>}</Screen>;
}

/* ---------- traffic ---------- */
function Traffic() {
  const [days, setDays] = useState(30);
  const st = useLoad(() => rpc("admin_traffic", { p_days: days }), [days]);
  return <Screen st={st}>{t => {
    const signups = t.sources.reduce((a, x) => a + Number(x.signups), 0);
    const maxPg = Math.max(1, ...t.pages.map(x => Number(x.views)));
    const devs = Object.entries(t.devices || {}), devTotal = devs.reduce((a, [, n]) => a + Number(n), 0) || 1;
    const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "—";
    return <>
      <div className="head"><div><h1>Traffic</h1><p className="sub">Visits to the website and app. No cookies or personal details, just a random id per browser.</p></div>
        <div className="seg">{[[7, "7 days"], [30, "30 days"], [90, "90 days"]].map(([d, l]) => <button key={d} className={days === d ? "on" : ""} data-d={d} onClick={() => setDays(d)}>{l}</button>)}</div></div>
      <div className="grid kpis">
        <Kpi l="Visitors" v={t.visitors} d={`${t.views} page views`} />
        <Kpi l="Opened the app" v={t.app_opens} d={`${pct(t.app_opens, t.visitors)} of visitors`} />
        <Kpi l="New families" v={signups} d={`${pct(signups, t.visitors)} of visitors`} />
      </div>
      <div className="card" style={{ marginTop: 16 }}><div className="between"><h2>Visitors per day</h2></div><BarChart id="tch" rows={t.daily} o={{ key: "visitors", aria: `Daily visitors for the last ${days} days`, tip: r => `${r.visitors} visitor${r.visitors == 1 ? "" : "s"} · ${r.views} page view${r.views == 1 ? "" : "s"}`, head: ["Visitors", "Page views"], cells: r => [r.visitors, r.views] }} /></div>
      <div className="grid two">
        <div className="card"><h2>Where they came from</h2><p className="sub" style={{ fontSize: 13 }}>Add <b>?utm_source=instagram</b> (or any name) to links you share to see them here.</p>
          {t.sources.length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>Source</th><th className="num">Visitors</th><th className="num">New families</th><th className="num">Rate</th></tr></thead><tbody>{t.sources.map((x, i) => <tr key={i}><td>{x.src === "unknown" ? <span className="sub">not tracked</span> : x.src}</td><td className="num tab">{x.visitors}</td><td className="num tab">{x.signups}</td><td className="num tab">{pct(x.signups, x.visitors)}</td></tr>)}</tbody></table></div> : <div className="empty">No visits yet.</div>}</div>
        <div className="card"><h2>Top pages</h2>{t.pages.length ? <div className="bars" style={{ marginTop: 12 }}>{t.pages.map((x, i) => <div key={i} className="r"><span style={{ overflowWrap: "anywhere" }}>{x.path}</span><span className="t"><i style={{ width: Math.max(3, x.views / maxPg * 100) + "%" }}></i></span><span className="tab">{x.views}</span></div>)}</div> : <div className="empty">No visits yet.</div>}
          {devs.length ? <><h2 style={{ marginTop: 20 }}>Devices</h2><div className="bars" style={{ marginTop: 12 }}>{devs.sort((a, b) => b[1] - a[1]).map(([d, n]) => <div key={d} className="r"><span style={{ textTransform: "capitalize" }}>{d}</span><span className="t"><i style={{ width: Math.max(3, n / devTotal * 100) + "%" }}></i></span><span className="tab">{pct(n, devTotal)}</span></div>)}</div></> : null}</div>
      </div>
    </>;
  }}</Screen>;
}

/* ---------- support ---------- */
const TK_STATUS = { open: "Needs reply", waiting: "Waiting on family", resolved: "Resolved" };
const TK_CAT = { question: "Question", bug: "Bug", billing: "Billing", account: "Account", idea: "Idea", other: "Other" };
const TkBadge = ({ st }) => <span className={"badge b-" + st}>{TK_STATUS[st] || st}</span>;
const PrBadge = ({ p }) => p === "normal" ? null : <span className={"badge b-" + p}>{p[0].toUpperCase() + p.slice(1)}</span>;
const SUPPORT = { f: "open", q: "", openTicket: null };
function Support() {
  const A = useA(), [f, setF] = useState(SUPPORT.f), [q, dq, setQ] = useSearch(SUPPORT.q);
  const st = useLoad(() => rpc("admin_tickets", { p_status: f, p_q: dq.trim() }), [f, dq]);
  useEffect(() => { if (st.d && SUPPORT.openTicket) { const id = SUPPORT.openTicket; SUPPORT.openTicket = null; A.overlay({ kind: "ticket", id }); } }, [st.d]);
  return <>
    <div className="head"><div><h1>Support</h1><p className="sub">Requests from the app and the website's contact form. Replies to app users show up in their app.</p></div>
      <div className="row" style={{ flexWrap: "wrap" }}><button className="btn ghost sm" id="sr" onClick={() => A.overlay({ kind: "saved" })}>Saved replies</button><button className="btn sm" id="tn" onClick={() => A.overlay({ kind: "newticket" })}>+ New ticket</button></div></div>
    <div className="between" style={{ flexWrap: "wrap", gap: 10, marginBottom: 12 }}><div className="seg">{[["open", "Needs reply"], ["waiting", "Waiting"], ["mine", "Mine"], ["resolved", "Resolved"], ["all", "All"]].map(([k, l]) => <button key={k} className={f === k ? "on" : ""} data-tf={k} onClick={() => { SUPPORT.f = k; setF(k); }}>{l}</button>)}</div>
      <input className="search" id="q" placeholder="Search subject, email or #number" value={q} onChange={e => { SUPPORT.q = e.target.value; setQ(e.target.value); }} /></div>
    <div id="tl"><Screen st={st}>{rows => rows.length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>#</th><th>Request</th><th>From</th><th>Type</th><th>Status</th><th>Updated</th><th>Owner</th></tr></thead><tbody>
      {rows.map(t => <tr key={t.id} className="click" data-id={t.id} onClick={() => A.overlay({ kind: "ticket", id: t.id })}><td className="tab">{t.number}</td><td><span className="tk-sub">{t.last_from === "customer" && t.status === "open" ? "● " : ""}{t.subject}</span><span className="tk-prev">{t.preview || ""}</span></td>
        <td>{t.name || t.email}<br /><small className="sub">{t.tribe_name ? t.tribe_name : t.source === "website" ? "website" : t.email}</small></td>
        <td>{TK_CAT[t.category] || t.category} <PrBadge p={t.priority} /></td><td><TkBadge st={t.status} /></td><td>{ago(t.updated_at)}</td><td>{t.assignee ? t.assignee.split("@")[0] : <span className="sub">—</span>}</td></tr>)}</tbody></table></div>
      : <div className="card empty">{f === "open" ? "Nothing needs a reply. Nice." : "No requests here."}</div>}</Screen></div>
  </>;
}
function TicketDrawer({ id, close }) {
  const A = useA(), [d, setD] = useState(null), [n, setN] = useState(0), [busy, setBusy] = useState(""), body = useRef(null), note = useRef(null);
  useEffect(() => { Promise.all([sb.from("tickets").select("*").eq("id", id).maybeSingle(), sb.from("ticket_messages").select("*").eq("ticket_id", id).order("created_at"), sb.from("admin_emails").select("email"), sb.from("saved_replies").select("*").order("title")])
    .then(([tr, mr, ar, sr]) => { if (!tr.data) { A.toast("Couldn't open that ticket"); close(); return; } setD({ t: tr.data, msgs: mr.data || [], admins: (ar.data || []).map(a => a.email), saved: sr.data || [] }); }); }, [id, n]);
  if (!d) return null;
  const { t, msgs, admins, saved } = d, c = t.context || {}, inApp = !!t.user_id;
  const Sel = ({ sid, opts, cur }) => <select id={sid} defaultValue={cur} onChange={upd}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  async function upd(e) { const f = e.target.closest(".drawer"), g = s => f.querySelector(s).value; await rpc("admin_ticket_update", { p_ticket: id, p_status: g("#t-st"), p_priority: g("#t-pr"), p_category: g("#t-ca"), p_assignee: g("#t-as") }); A.toast("Saved"); A.refreshCounts(); }
  const send = async (e, status) => {
    e.preventDefault();
    const text = body.current.value.trim(), internal = note.current.checked;
    if (!text) return body.current.focus();
    setBusy(status);
    try { await rpc("admin_ticket_reply", { p_ticket: id, p_body: text, p_internal: internal, p_status: status }); }
    catch (x) { setBusy(""); return A.toast(x.message || "Couldn't send"); }
    if (!internal && !inApp) location.href = `mailto:${encodeURIComponent(t.email)}?subject=${encodeURIComponent("Re: " + t.subject + " [#" + t.number + "]")}&body=${encodeURIComponent(text)}`;
    A.toast(internal ? "Note added" : status === "resolved" ? "Sent and resolved" : "Reply sent");
    A.refreshCounts(); body.current.value = ""; note.current.checked = false; setBusy(""); setN(n + 1); if (A.view === "support") A.reload();
  };
  const fam = async () => { const rows = await rpc("admin_tribes", { p_q: t.tribe_code, p_limit: 5, p_offset: 0 }); const ft = rows.find(r => r.code === t.tribe_code); if (ft) A.overlay({ kind: "family", t: ft }); };
  return <Scrim close={close}><div className="drawer" key={id}>
    <div className="between" style={{ alignItems: "flex-start" }}><div style={{ minWidth: 0 }}><p className="sub" style={{ margin: 0 }}>#{t.number} · {t.source === "website" ? "from the website" : t.source === "admin" ? "started by the team" : "from the app"} · {fmtD(t.created_at)}</p><h1 style={{ fontSize: 24, overflowWrap: "anywhere" }}>{t.subject}</h1></div><button className="btn ghost sm" data-x="">Close</button></div>
    <div><b>{t.name || t.email}</b> <span className="sub">{t.name ? t.email : ""}</span>{t.tribe_code ? <> · <button className="pill" data-fam={t.tribe_code} onClick={fam}>Family {t.tribe_code}</button></> : null}
      <div className="ctx" style={{ marginTop: 6 }}>{[c.device, c.plan && "plan: " + c.plan, c.lang && "language: " + c.lang, c.view && "screen: " + c.view, c.phone && "phone: " + c.phone].filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</div></div>
    <div className="ctl">
      <div className="field"><label htmlFor="t-st">Status</label><Sel sid="t-st" opts={Object.entries(TK_STATUS)} cur={t.status} /></div>
      <div className="field"><label htmlFor="t-pr">Priority</label><Sel sid="t-pr" opts={[["low", "Low"], ["normal", "Normal"], ["high", "High"], ["urgent", "Urgent"]]} cur={t.priority} /></div>
      <div className="field"><label htmlFor="t-ca">Type</label><Sel sid="t-ca" opts={Object.entries(TK_CAT)} cur={t.category} /></div>
      <div className="field"><label htmlFor="t-as">Owner</label><Sel sid="t-as" opts={[["", "Nobody"], ...admins.map(a => [a, a])]} cur={t.assignee || ""} /></div>
    </div>
    <div className="thread">{msgs.map(x => <div key={x.id} className={"msg " + (x.internal ? "note" : x.author)}><div className="who"><b>{x.internal ? "Internal note · " : ""}{x.author === "team" ? (x.author_email || "Team").split("@")[0] : (t.name || t.email)}</b><span>{ago(x.created_at)}</span></div>{x.body}</div>)}</div>
    <form id="tk-form" style={{ display: "flex", flexDirection: "column", gap: 10 }} onSubmit={e => send(e, "waiting")}>
      {saved.length ? <select id="t-sv" aria-label="Insert a saved reply" value="" onChange={e => { const r = saved.find(x => String(x.id) === e.target.value); if (r) { const b = body.current; b.value = (b.value ? b.value + "\n\n" : "") + r.body; b.focus(); } }} style={{ border: "1.5px solid var(--line)", background: "var(--surface)", borderRadius: 12, padding: "10px 12px" }}><option value="">Insert a saved reply…</option>{saved.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}</select> : null}
      <textarea id="t-body" ref={body} rows={6} maxLength={5000} placeholder={inApp ? "Write a reply. They'll see it in the app." : "Write a reply, then send it by email too."} style={{ border: "1.5px solid var(--line)", borderRadius: 14, padding: "11px 13px", font: "inherit", fontSize: 15 }}></textarea>
      <label className="row" style={{ gap: 8, fontSize: 14 }}><input type="checkbox" id="t-note" ref={note} style={{ width: 18, height: 18, accentColor: "var(--sage)" }} />Internal note (only the team sees it)</label>
      {inApp ? null : <p className="sub" style={{ margin: 0, fontSize: 13 }}>{t.email} doesn't have the app, so after sending, your email app opens with the reply ready to go.</p>}
      <div className="row" style={{ flexWrap: "wrap" }}><button className="btn" data-send="waiting" disabled={!!busy} onClick={e => send(e, "waiting")}>Send</button><button className="btn ghost" data-send="resolved" disabled={!!busy} onClick={e => send(e, "resolved")}>Send and resolve</button></div>
    </form></div></Scrim>;
}
function NewTicketModal({ close }) {
  const A = useA(), f = useRef(null);
  const submit = async e => {
    e.preventDefault();
    const g = s => f.current.querySelector(s).value.trim(), em = g("#n-e"), sub = g("#n-s"), body = g("#n-b");
    try { const r = await rpc("admin_ticket_new", { p_email: em, p_subject: sub, p_body: body, p_category: g("#n-c") });
      close();
      if (!r.in_app) location.href = `mailto:${encodeURIComponent(em)}?subject=${encodeURIComponent(sub + " [#" + r.number + "]")}&body=${encodeURIComponent(body)}`;
      A.toast("Ticket #" + r.number + " created"); SUPPORT.f = "waiting"; SUPPORT.openTicket = r.id; A.go("support", true);
    } catch (x) { A.toast(x.message || "Couldn't create it"); }
  };
  return <Scrim center close={close}><form className="modal" id="nt" ref={f} onSubmit={submit}><h1 style={{ fontSize: 26 }}>New ticket</h1><p className="sub" style={{ margin: 0 }}>Reach out to a family first. If their email has a HeyTribe login, they'll see it in the app.</p>
    <div className="field"><label htmlFor="n-e">Email</label><input id="n-e" type="email" required /></div>
    <div className="field"><label htmlFor="n-s">Subject</label><input id="n-s" maxLength={140} required /></div>
    <div className="field"><label htmlFor="n-c">Type</label><select id="n-c">{Object.entries(TK_CAT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
    <div className="field"><label htmlFor="n-b">Message</label><textarea id="n-b" rows={5} maxLength={5000} required></textarea></div>
    <div className="row" style={{ justifyContent: "flex-end" }}><button type="button" className="btn ghost" data-x="">Cancel</button><button className="btn">Create</button></div></form></Scrim>;
}
function SavedRepliesModal({ close }) {
  const A = useA(), [list, setList] = useState(null), [n, setN] = useState(0), f = useRef(null);
  useEffect(() => { sb.from("saved_replies").select("*").order("title").then(r => setList(r.data || [])); }, [n]);
  if (!list) return null;
  const add = async e => { e.preventDefault(); const q = await sb.from("saved_replies").insert({ title: f.current.querySelector("#s-t").value.trim(), body: f.current.querySelector("#s-b").value.trim() }); if (q.error) return A.toast(q.error.message); f.current.reset(); setN(n + 1); };
  return <Scrim center close={close}><div className="modal"><div className="between"><h1 style={{ fontSize: 26 }}>Saved replies</h1><button className="btn ghost sm" data-x="">Done</button></div>
    <div className="list">{list.length ? list.map(x => <div key={x.id} className="li" style={{ alignItems: "flex-start" }}><div className="t"><b>{x.title}</b><small style={{ whiteSpace: "pre-wrap" }}>{x.body}</small></div><button className="btn danger sm" data-del={x.id} onClick={async () => { await sb.from("saved_replies").delete().eq("id", x.id); setN(n + 1); }}>Delete</button></div>) : <div className="sub">None yet.</div>}</div>
    <form id="sf" ref={f} onSubmit={add} style={{ display: "flex", flexDirection: "column", gap: 10, borderTop: "1px solid var(--line)", paddingTop: 14 }}><b>Add one</b>
      <div className="field"><label htmlFor="s-t">Title</label><input id="s-t" maxLength={80} required /></div>
      <div className="field"><label htmlFor="s-b">Reply</label><textarea id="s-b" rows={4} maxLength={5000} required style={{ border: "1.5px solid var(--line)", borderRadius: 14, padding: "10px 12px", font: "inherit" }}></textarea></div>
      <button className="btn" style={{ alignSelf: "flex-start" }}>Save</button></form></div></Scrim>;
}

/* ---------- errors ---------- */
function Errors() {
  const A = useA();
  const st = useLoad(() => rpc("admin_errors", { p_days: 7 }), []);
  const where = { site: "Website", app: "App", admin: "Admin" };
  const browser = ua => !ua ? "" : /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Other";
  return <Screen st={st}>{rows => <>
    <div className="head"><div><h1>Errors</h1><p className="sub">Problems families' browsers ran into in the last 7 days, grouped by message. Most come and go with bad connections; a number that keeps climbing is worth fixing.</p></div><button className="btn ghost sm" id="rf" onClick={A.reload}>Refresh</button></div>
    {rows.length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>Message</th><th>Where</th><th className="num">Times</th><th className="num">People</th><th>Last seen</th><th>Browser</th></tr></thead><tbody>
      {rows.map((r, i) => <tr key={i}><td><div className="err-msg">{r.message}</div>{r.source ? <small className="sub">{r.source.replace(/^https?:\/\/[^/]+/, "")}{r.line ? ":" + r.line : ""}</small> : null}</td><td>{where[r.area] || r.area}<br /><small className="sub">{r.path || ""}</small></td><td className="num tab">{r.n}</td><td className="num tab">{r.visitors}</td><td>{ago(r.last_at)}</td><td>{browser(r.ua)}</td></tr>)}</tbody></table></div>
      : <div className="card empty">No errors in the last 7 days.</div>}
  </>}</Screen>;
}

/* ---------- team ---------- */
const ROLES = [["owner", "Owner", "everything, including the team"], ["admin", "Admin", "everything except the team"], ["support", "Support", "support, families and people"], ["marketing", "Marketing", "marketing and traffic"], ["readonly", "Read only", "looks, changes nothing"]];
const roleName = r => (ROLES.find(x => x[0] === r) || [r, r])[1];
function Team() {
  const A = useA(), me = A.me, owner = me?.role === "owner", seeLog = owner || me?.role === "admin", f = useRef(null);
  const [arm, setArm] = useState(null);
  const st = useLoad(async () => { const [rows, log] = await Promise.all([rpc("admin_team"), seeLog ? rpc("admin_audit_recent", { p_limit: 100 }) : Promise.resolve([])]); return { rows, log }; }, []);
  const fail = x => A.toast(/not allowed|42501/i.test(x.message || "") ? "Only an owner can change the team." : (x.message || "Something went wrong."));
  return <Screen st={st}>{({ rows, log }) => <>
    <div className="head"><div><h1>Team</h1><p className="sub">Who can open this admin and what they can do. Everyone signs in with their own login.</p></div></div>
    <div className="card"><div className="tblwrap"><table className="tbl"><thead><tr><th>Email</th><th>Role</th><th>Login</th><th>Last sign-in</th>{owner ? <th></th> : null}</tr></thead><tbody>
      {(rows || []).map(r => <tr key={r.email}><td><b>{r.email}</b>{r.email === me?.email ? <> <span className="sub">(you)</span></> : null}</td><td>{owner && r.email !== me?.email ? <select data-role={r.email} aria-label={"Role for " + r.email} defaultValue={r.role} onChange={async e => { try { await rpc("admin_team_set", { p_email: r.email, p_role: e.target.value }); A.toast("Role saved"); A.reload(); } catch (x) { fail(x); A.reload(); } }}>{ROLES.map(x => <option key={x[0]} value={x[0]}>{x[1]}</option>)}</select> : roleName(r.role)}</td><td>{r.linked ? "Linked" : <span className="sub">Not signed in yet</span>}</td><td>{fmtD(r.last_sign_in)}</td>{owner ? <td>{r.email !== me?.email ? <button className="btn ghost sm" data-rm={r.email} onClick={async () => { if (arm === r.email) { try { await rpc("admin_team_remove", { p_email: r.email }); A.toast("Removed"); A.reload(); } catch (x) { fail(x); } } else setArm(r.email); }}>{arm === r.email ? "Tap again to remove" : "Remove"}</button> : null}</td> : null}</tr>)}
    </tbody></table></div></div>
    {owner ? <div className="card" style={{ marginTop: 16 }}><h2>Add someone</h2><p className="sub" style={{ fontSize: 13 }}>They create their login on this page with that email. The first confirmed sign-in links it.</p>
      <form id="tf" ref={f} onSubmit={async e => { e.preventDefault(); try { await rpc("admin_team_set", { p_email: f.current.querySelector("#t-em").value, p_role: f.current.querySelector("#t-ro").value }); A.toast("Added"); A.reload(); } catch (x) { fail(x); } }} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10, alignItems: "center" }}><input id="t-em" className="search" type="email" placeholder="name@example.com" required style={{ flex: "1 1 240px" }} /><select id="t-ro" defaultValue="support">{ROLES.map(x => <option key={x[0]} value={x[0]}>{x[1]}: {x[2]}</option>)}</select><button className="btn sm">Add</button></form></div> : <p className="sub" style={{ marginTop: 12 }}>Only an owner can add people or change roles.</p>}
    {seeLog ? <div className="card" style={{ marginTop: 16 }}><h2>Audit log</h2><p className="sub" style={{ fontSize: 13 }}>Every change made from the admin, newest first. Entries can't be edited or deleted.</p>
      {(log || []).length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>When</th><th>Who</th><th>What</th><th>On</th></tr></thead><tbody>{log.map((x, i) => <tr key={i}><td>{new Date(x.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</td><td>{x.admin_email || "System"}</td><td>{x.action}</td><td>{x.target_id || ""}</td></tr>)}</tbody></table></div> : <div className="empty">Nothing yet.</div>}</div> : null}
  </>}</Screen>;
}

/* ---------- marketing ---------- */
const CHANNEL = { paid: "Paid ads", organic: "Organic search", social: "Social", referral: "Referral", email: "Email", partner: "Partner", direct: "Direct", unknown: "Not tracked" };
const PLATFORMS = ["meta", "google", "tiktok", "apple_search_ads", "reddit", "other"];
function csvCells(line) { const out = []; let cur = "", q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ",") { out.push(cur.trim()); cur = ""; } else cur += c; } out.push(cur.trim()); return out; }
const CSV_HEAD = { date: "date", day: "date", reporting_starts: "date", platform: "platform", network: "platform", source: "platform", campaign: "campaign", campaign_name: "campaign", utm_campaign: "campaign", spend: "spend", cost: "spend", amount_spent: "spend", amount_spent_usd: "spend", impressions: "impressions", clicks: "clicks", link_clicks: "clicks", conversions: "conversions", results: "conversions" };
export function parseSpend(text, fallback) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) throw new Error("The file needs a header row and at least one row of data.");
  if (lines.length > 5001) throw new Error("Import up to 5,000 rows at a time.");
  const head = csvCells(lines[0]).map(h => CSV_HEAD[h.toLowerCase().replace(/[^a-z_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "")] || null);
  if (!head.includes("date") || !head.includes("spend")) throw new Error("Couldn't find a date and a spend column.");
  return lines.slice(1).map(line => { const c = csvCells(line), r = {}; head.forEach((h, i) => { if (h && c[i] !== undefined) r[h] = c[i]; });
    r.platform = (r.platform || fallback || "").toLowerCase(); if (!r.platform) throw new Error("Some rows have no platform. Pick one for the whole file.");
    const d = new Date(r.date); if (!r.date || isNaN(d)) throw new Error(`"${r.date || ""}" isn't a date.`); r.date = d.toISOString().slice(0, 10);
    r.spend = String(Number(String(r.spend || "0").replace(/[$,\s]/g, "")) || 0);
    for (const k of ["impressions", "clicks", "conversions"]) r[k] = String(Math.round(Number(String(r[k] || "0").replace(/[,\s]/g, "")) || 0));
    return r; });
}
function Marketing() {
  const A = useA(), [mdays, setMdays] = useState(30), [err, setErr] = useState(""), sf = useRef(null), cf = useRef(null);
  const st = useLoad(() => rpc("admin_marketing", { p_days: mdays }), [mdays]);
  const edit = A.me?.role !== "readonly";
  const importSpend = async e => { e.preventDefault(); setErr(""); const g = s => sf.current.querySelector(s);
    try { const rows = parseSpend(await g("#s-file").files[0].text(), g("#s-pl").value); const n = await rpc("admin_import_spend", { p_rows: rows }); A.toast(`Imported ${n} rows, $${rows.reduce((a, r) => a + Number(r.spend), 0).toFixed(2)} of spend`); A.reload(); }
    catch (x) { setErr(/42501|not allowed/i.test(x.message || "") ? "Your role can't import spend." : (x.message || "Something went wrong.")); } };
  const saveCampaign = async e => { e.preventDefault(); const g = s => cf.current.querySelector(s).value; const c = v => { v = String(v || "").replace(/[$,\s]/g, ""); return v ? Math.round(Number(v) * 100) : null; };
    try { await rpc("admin_campaign_save", { p: { name: g("#c-n").trim(), utm_campaign: g("#c-u").trim() || null, platform: g("#c-p"), channel: "paid", budget_cents: c(g("#c-b")), target_cac_cents: c(g("#c-t")), start_date: g("#c-s") || null, end_date: g("#c-e") || null, status: "active" } }); A.toast("Campaign saved"); A.reload(); }
    catch (x) { A.toast(x.message || "Couldn't save"); } };
  return <Screen st={st}>{d => {
    const usd = n => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: n < 100 ? 2 : 0 });
    const pc = (a, b) => b ? Math.round(a / b * 100) + "%" : "–";
    const spend = d.spend.reduce((a, r) => a + r.spend_cents, 0) / 100, signups = d.channels.reduce((a, r) => a + r.signups, 0), paid = d.channels.find(c => c.channel === "paid");
    const cac = d.new_paying > 0 && spend > 0 ? spend / d.new_paying : null, top = Math.max(1, ...d.daily.map(x => x.signups));
    const empty = (n, t) => <tr><td colSpan={n} className="sub">{t}</td></tr>;
    return <>
      <div className="head"><div><h1>Marketing</h1><p className="sub">Where new families come from, what ads cost, and what each campaign brings back.</p></div>
        <div className="row" style={{ gap: 6 }}>{[7, 30, 90, 365].map(n => <button key={n} className={"btn " + (n === mdays ? "" : "ghost") + " sm"} data-md={n} onClick={() => setMdays(n)}>{n === 365 ? "1 year" : n + " days"}</button>)}</div></div>
      <div className="grid kpis"><Kpi l="New families" v={signups} d={`${d.attributed_share ?? 0}% have a known source`} /><Kpi l="From paid ads" v={paid?.signups ?? 0} d={`${pc(paid?.paid ?? 0, paid?.signups ?? 0)} became paying`} /><Kpi l="Ad spend" v={usd(spend)} d={`${d.spend.length} platform${d.spend.length === 1 ? "" : "s"}`} /><Kpi l="Cost per paying family" v={cac ? usd(cac) : "–"} d={`${d.new_paying} new paying`} /></div>
      <div className="card" style={{ marginTop: 16, minWidth: 0, maxWidth: "100%" }}><h2>New families by day</h2><div role="img" aria-label="New families per day" style={{ display: "flex", alignItems: "flex-end", gap: d.daily.length > 90 ? 0 : 2, height: 110, marginTop: 12, width: "100%", minWidth: 0 }}>{d.daily.map((x, i) => <span key={i} title={`${x.date}: ${x.signups}`} style={{ flex: "1 1 0", minWidth: 0, height: Math.max(2, x.signups / top * 100) + "%", background: x.signups ? "var(--sage-ink)" : "var(--line)", borderRadius: 2 }}></span>)}</div></div>
      <div className="card" style={{ marginTop: 16 }}><h2>Channels</h2><div className="tblwrap"><table className="tbl"><thead><tr><th>Channel</th><th className="num">Families</th><th className="num">Second person joined</th><th className="num">Trials</th><th className="num">Paying</th><th className="num">To paying</th></tr></thead><tbody>{d.channels.length ? d.channels.map((c, i) => <tr key={i}><td>{CHANNEL[c.channel] || c.channel}</td><td className="num tab">{c.signups}</td><td className="num tab">{c.activated}</td><td className="num tab">{c.trials}</td><td className="num tab">{c.paid}</td><td className="num tab">{pc(c.paid, c.signups)}</td></tr>) : empty(6, "No new families in this range.")}</tbody></table></div></div>
      <div className="card" style={{ marginTop: 16 }}><h2>Campaigns</h2><div className="tblwrap"><table className="tbl"><thead><tr><th>Campaign</th><th>Source</th><th className="num">Families</th><th className="num">Paying</th><th className="num">Spend</th><th className="num">Cost per paying</th></tr></thead><tbody>{d.campaigns.length ? d.campaigns.map((c, i) => <tr key={i}><td>{c.utm_campaign}</td><td>{c.source || "–"}</td><td className="num tab">{c.signups}</td><td className="num tab">{c.paid}</td><td className="num tab">{c.spend_cents ? usd(c.spend_cents / 100) : "–"}</td><td className="num tab">{c.paid && c.spend_cents ? usd(c.spend_cents / 100 / c.paid) : "–"}</td></tr>) : empty(6, "No tagged families yet. Add utm_campaign to ad and post links and they show up here.")}</tbody></table></div></div>
      <div className="card" style={{ marginTop: 16 }}><h2>Spend by platform</h2><div className="tblwrap"><table className="tbl"><thead><tr><th>Platform</th><th className="num">Spend</th><th className="num">Impressions</th><th className="num">Clicks</th><th className="num">Conversions</th></tr></thead><tbody>{d.spend.length ? d.spend.map((x, i) => <tr key={i}><td>{x.platform.replace(/_/g, " ")}</td><td className="num tab">{usd(x.spend_cents / 100)}</td><td className="num tab">{x.impressions.toLocaleString()}</td><td className="num tab">{x.clicks.toLocaleString()}</td><td className="num tab">{x.conversions.toLocaleString()}</td></tr>) : empty(5, "No spend imported for this range.")}</tbody></table></div></div>
      {d.campaign_list.length ? <div className="card" style={{ marginTop: 16 }}><h2>Planned campaigns</h2><div className="tblwrap"><table className="tbl"><thead><tr><th>Name</th><th>Tag</th><th>Platform</th><th className="num">Budget</th><th className="num">Target cost per paying</th><th>Status</th></tr></thead><tbody>{d.campaign_list.map((c, i) => <tr key={i}><td>{c.name}</td><td>{c.utm_campaign || "–"}</td><td>{c.platform || "–"}</td><td className="num tab">{c.budget_cents ? usd(c.budget_cents / 100) : "–"}</td><td className="num tab">{c.target_cac_cents ? usd(c.target_cac_cents / 100) : "–"}</td><td>{c.status}</td></tr>)}</tbody></table></div></div> : null}
      {edit ? <div className="grid two" style={{ marginTop: 16 }}>
        <div className="card"><h2>Import ad spend</h2><p className="sub" style={{ fontSize: 13 }}>Export a daily report from the ad platform and upload it. Columns are matched by name: date, campaign, spend, impressions, clicks, conversions. Importing a day again replaces it.</p>
          <form id="sf" ref={sf} onSubmit={importSpend} style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}><input id="s-file" type="file" accept=".csv,text/csv" required aria-label="CSV file" /><select id="s-pl" aria-label="Platform"><option value="">Platform: from the file</option>{PLATFORMS.map(p => <option key={p} value={p}>{p.replace(/_/g, " ")}</option>)}</select><button className="btn sm" style={{ alignSelf: "flex-start" }}>Import spend</button><p className="err" id="s-er">{err}</p></form></div>
        <div className="card"><h2>Plan a campaign</h2><form id="cf" ref={cf} onSubmit={saveCampaign} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
          <input id="c-n" className="search" placeholder="Name" required style={{ gridColumn: "1/-1" }} /><input id="c-u" className="search" placeholder="utm_campaign tag" /><select id="c-p" aria-label="Platform">{PLATFORMS.map(p => <option key={p} value={p}>{p.replace(/_/g, " ")}</option>)}</select>
          <input id="c-b" className="search" inputMode="decimal" placeholder="Budget ($)" /><input id="c-t" className="search" inputMode="decimal" placeholder="Target cost per paying ($)" />
          <label className="sub" style={{ fontSize: 12.5 }}>Start<input id="c-s" type="date" className="search" style={{ width: "100%" }} /></label><label className="sub" style={{ fontSize: 12.5 }}>End<input id="c-e" type="date" className="search" style={{ width: "100%" }} /></label>
          <button className="btn sm" style={{ justifySelf: "start" }}>Save campaign</button></form></div></div> : null}
    </>;
  }}</Screen>;
}

/* ---------- shell ---------- */
const PAGES = { overview: Overview, traffic: Traffic, families: Families, people: People, billing: Billing, roadmap: Roadmap, inbox: Inbox, support: Support, errors: Errors, marketing: Marketing, team: Team, settings: Settings };
const OVERLAYS = { family: FamilyDrawer, ticket: TicketDrawer, item: ItemModal, newticket: NewTicketModal, saved: SavedRepliesModal };

export default function Admin() {
  const [phase, setPhase] = useState({ k: "loading" });
  const [me, setMe] = useState(null), [stats, setStats] = useState(null);
  const [view, setView] = useState("overview"), [tick, setTick] = useState(0), [, bumpN] = useState(0);
  const [ov, setOv] = useState(null), [toasts, setToasts] = useState([]);
  const toast = useCallback(t => { const id = Math.random(); setToasts(x => [...x, { id, t }]); setTimeout(() => setToasts(x => x.filter(y => y.id !== id)), 2400); }, []);
  const go = useCallback((v, force) => { setView(v); history.replaceState(null, "", "#" + v); setOv(null); if (force) setTick(t => t + 1); }, []);
  const boot = useCallback(async () => {
    const { data } = await sb.auth.getSession();
    if (!data.session) return setPhase({ k: "login" });
    try {
      const w = await rpc("admin_whoami");
      if (!w.admin) return setPhase({ k: "denied", email: data.session.user.email });
      setMe(w); setStats(await rpc("admin_stats").catch(() => null));
      const h = location.hash.slice(1);
      setView(VIEWS.some(v => v[0] === h) ? h : "overview");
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
      } else {
        boot();
      }
    };
    if (window.supabase && window.HEYTRIBE) start(); else addEventListener("load", start, { once: true });
    const onInstall = e => { e.preventDefault(); INSTALL_EVT = e; bumpN(n => n + 1); };
    addEventListener("beforeinstallprompt", onInstall);
    return () => removeEventListener("beforeinstallprompt", onInstall);
  }, []);
  useEffect(() => {
    const onHash = () => { const v = location.hash.slice(1); if (me && VIEWS.some(x => x[0] === v)) setView(v); };
    addEventListener("hashchange", onHash); return () => removeEventListener("hashchange", onHash);
  }, [me]);
  const A = { me, view, tick, toast, go, setStats, reload: () => setTick(t => t + 1), bump: () => bumpN(n => n + 1), overlay: setOv,
    refreshCounts: async () => { try { setStats(await rpc("admin_stats")); } catch (e) { } } };
  let body;
  if (phase.k === "loading") body = null;
  else if (phase.k === "login") body = <LoginView key="login" />;
  else if (phase.k === "newpw") body = <NewPasswordView done={boot} />;
  else if (phase.k === "denied") body = <DeniedView email={phase.email} />;
  else if (phase.k === "error") body = <div className="login"><div className="box card"><h1 style={{ fontSize: 26 }}>Can't reach the database</h1><p className="sub">{phase.msg}</p><button className="btn ghost" onClick={() => location.reload()}>Try again</button></div></div>;
  else {
    const n = stats?.tickets_open || 0, Page = PAGES[view] || Overview;
    body = <div className="shell"><aside className="side">
      <div className="brand"><AMark w={24} /><span className="ht-word">Hey Tribe</span><span className="tag">Admin</span></div>
      {VIEWS.map(([v, l, i]) => <button key={v} className={"nav " + (view === v ? "on" : "")} data-v={v} onClick={() => go(v, true)}><Ico n={i} /><span>{l}</span>{v === "support" && n ? <span className="n">{n}</span> : null}{v === "errors" && stats?.errors_24h ? <span className="n">{stats.errors_24h}</span> : null}</button>)}
      <div className="me"><span>{me?.email || ""}</span><a href="https://www.heytribe.app/app/" target="_blank" rel="noopener">Open the app</a><button style={{ textAlign: "left", color: "var(--sage-ink)", fontWeight: 600 }} id="so" onClick={() => sb.auth.signOut()}>Sign out</button></div>
    </aside><main className="main" id="main"><Page key={view} /></main></div>;
  }
  const O = ov && OVERLAYS[ov.kind];
  return <Ctx.Provider value={A}>
    <div id="root">{body}</div>
    {O ? <O key={ov.kind + (ov.id || ov.t?.code || ov.it?.id || "")} {...ov} close={() => setOv(null)} /> : null}
    {toasts.map(x => <div key={x.id} className="toast">{x.t}</div>)}
  </Ctx.Provider>;
}
