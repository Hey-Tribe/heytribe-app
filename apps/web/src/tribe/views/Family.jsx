// Kid view, and Family & settings.
import { S, G, UI, mem, meId, sorted, todayKey, dowIdx, fmtT, ymd, addDays, monday, fromHHMM, DOW_LONG, knownTribes,
  store, isParent, lang } from "../core.js";
import { Ico, Face, PageHead, SecHead, TickB } from "../ui.jsx";
import { eventsOn } from "../logic.js";
import { AccessCard, PlanCard, InstallCard, RemindersCard, SupportCard } from "../cards.jsx";
import { aiConsent } from "../ht.jsx";
import { Today } from "./Today.jsx";

export function Kid() {
  const m = mem(UI.kid); if (!m) { UI.view = "today"; return Today(); }
  const k = todayKey(), d = new Date(), ti = dowIdx(d), base = monday(d);
  const evs = eventsOn(k).filter(e => e.member === m.id || e.member === "all");
  const rts = S.routines.filter(r => r.member === m.id).sort((a, b) => fromHHMM(a.time) - fromHHMM(b.time));
  const chs = S.chores.filter(c => c.member === m.id && (c.days || [0, 1, 2, 3, 4, 5, 6]).includes(ti));
  let stars = 0; S.chores.filter(c => c.member === m.id).forEach(c => { for (let i = 0; i < 7; i++) if (c.done && c.done[ymd(addDays(base, i))]) stars++; });
  return <div className="col" style={{ gap: 22 }}>
    <div className="between"><div className="row"><Face m={m} size={76} /><div className="col"><span className="hand" style={{ fontSize: 30, color: "var(--sage-ink)", lineHeight: 1 }}>Hi {m.name}!</span><span className="serif" style={{ fontSize: 30 }}>{DOW_LONG[ti]}</span></div></div><button className="btn ghost" data-act="kid-exit">Done</button></div>
    <div className="row" style={{ padding: "16px 18px", gap: 14, background: "var(--m-rose-bg)", borderRadius: 22 }}><span style={{ width: 54, height: 54, borderRadius: "50%", background: "var(--rose)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Ico n="star" s={26} sw={2} /></span><div className="col"><span className="serif tabular" style={{ fontSize: 30, lineHeight: 1 }}>{stars} {stars === 1 ? "star" : "stars"}</span><span className="small" style={{ color: "var(--rose-ink)", fontSize: 14 }}>this week{m.reward ? " · saving for " + m.reward : ""}</span></div></div>
    {evs.length ? <div className="col" style={{ gap: 10 }}><span className="eyebrow">Today</span>{evs.map(e => <div key={e.id} className="bigstep"><span className="serif tabular" style={{ fontSize: 19, width: 72, flexShrink: 0 }}>{fmtT(e.start)}</span><span>{e.title}</span></div>)}</div> : null}
    {rts.map(r => { const done = (r.done && r.done[k]) || {}; return <div key={r.id} className="col" style={{ gap: 10 }}><span className="eyebrow">{r.name}{r.time ? " · " + fmtT(fromHHMM(r.time)) : ""}</span>{(r.steps || []).map(s => <button key={s.id} className={"bigstep " + (done[s.id] ? "on" : "")} data-act="rstep" data-id={r.id} data-step={s.id} aria-pressed={!!done[s.id]}><span className="bx">{done[s.id] ? <TickB /> : null}</span><span className="txt">{s.text}</span></button>)}</div>; })}
    {chs.length ? <div className="col" style={{ gap: 10 }}><span className="eyebrow">Chores</span>{chs.map(c => { const on = !!(c.done && c.done[k]); return <button key={c.id} className={"bigstep chore " + (on ? "on" : "")} data-act="stamp" data-id={c.id} data-day={k} aria-pressed={on}><span className="bx">{on ? <Ico n="star" s={24} sw={2} /> : null}</span><span className="txt">{c.title}</span></button>; })}</div> : null}
    {!evs.length && !rts.length && !chs.length ? <div className="empty"><span className="hand">nothing to do today!</span>Ask a grown-up to add chores or a routine.</div> : null}
  </div>;
}

export function Family() {
  const t = S.tribe || { name: "Your tribe" }, me = meId(), known = knownTribes().filter(x => x.code !== G.TRIBE), ks = sorted(S.members).filter(m => m.style === "kid");
  const linkStyle = { color: "var(--rose-ink)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 };
  const SES = G.SESSION;
  return <>
    <PageHead title="Your tribe" />
    <div className="paper col" style={{ padding: 20, gap: 12, marginTop: 16 }}>
      <div className="between"><span className="serif" style={{ fontSize: 26, minWidth: 0, overflowWrap: "anywhere" }}>{t.name}</span><button className="small" data-act="tribe-rename" style={{ fontWeight: 600, color: "var(--sage-ink)" }}>Rename</button></div>
      <span className="eyebrow">Invite code</span>
      <div className="between" style={{ flexWrap: "wrap" }}><span className="code sel">{G.TRIBE}</span><button className="btn ghost" data-act="copy-code"><Ico n="copy" s={18} /> Copy invite</button></div>
      <p className="small" style={{ margin: 0, fontSize: 14, lineHeight: 1.45 }}>Anyone with this code can join and see your tribe, so share it only with family, grandparents or your sitter. They open HeyTribe, tap <b>Join with an invite code</b> and type it in.</p>
    </div>
    <SecHead label="People" attrs={{ "data-act": "member-new" }} action="Add someone" />
    <div className="paper" style={{ padding: "4px 16px" }}>{sorted(S.members).map(m => <div key={m.id} className="lrow"><Face m={m} size={40} /><span className="grow" style={{ fontWeight: 500 }}>{m.name}{m.style === "kid" || m.style === "baby" ? <> <span className="tag muted">{m.style}</span></> : null}</span>{m.id === me ? <span className="hand" style={{ fontSize: 15, color: "var(--sage-ink)" }}>that's you</span> : <button className="chip plain" data-act="setme" data-id={m.id}>That's me</button>}<button className="iconbtn" data-act="member-edit" data-id={m.id} aria-label={"Edit " + m.name} style={{ width: 36, height: 36 }}><Ico n="fwd" s={16} sw={2} /></button></div>)}</div>
    {ks.length ? <><SecHead label="Kid view" /><div className="chips">{ks.map(k => <button key={k.id} className="chip" data-act="kid-go" data-id={k.id}><Face m={k} size={28} />{lang() === "es" ? `Abrir la vista de ${k.name}` : `Open ${k.name}'s view`}</button>)}</div><p className="small" style={{ margin: "8px 0 0" }}>A big, simple screen with their routines and chores. Hand them the phone or leave it on a tablet.</p></> : null}
    <SecHead label="Switch tribe" />
    <div className="col" style={{ gap: 8 }}>
      {known.map(x => <button key={x.code} className="choice" data-act="switch-tribe" data-code={x.code}><span className="lic" style={{ background: "var(--sage-soft)", color: "var(--sage-ink)" }}><Ico n="home" s={22} /></span><span className="col grow"><b style={{ fontWeight: 600 }}>{x.name}</b><span className="small">Code {x.code}</span></span><Ico n="fwd" s={18} sw={2} /></button>)}
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><button className="btn ghost" data-act="onboard" data-mode="join">Join another tribe</button><button className="btn ghost" data-act="onboard" data-mode="create">Start a new tribe</button></div>
      <button className="small" data-act="leave-tribe" style={{ textAlign: "left", marginTop: 8, textDecoration: "underline", textUnderlineOffset: 3 }}>Leave this tribe</button>
    </div>
    <SecHead label="Appearance" /><div className="chips" style={{ marginTop: 0 }}>{[["auto", "Match my device"], ["light", "Light"], ["dark", "Dark"]].map(([k, l]) => <button key={k} className={"chip plain " + ((store.get("ht-theme") || "auto") === k ? "on" : "")} data-act="theme" data-t={k}>{l}</button>)}</div>
    <SecHead label="Language" /><div className="chips" style={{ marginTop: 0 }}>{[["en", "English"], ["es", "Español"]].map(([l, n]) => <button key={l} className={"chip " + (lang() === l ? "on" : "")} data-act="lang" data-l={l} data-no-tr="">{n}</button>)}</div>
    {AccessCard()}
    {PlanCard()}
    {InstallCard()}
    {RemindersCard()}
    {SupportCard()}
    {SES ? <><SecHead label="Your account" /><div className="paper col" style={{ padding: 16, gap: 10 }}><span style={{ fontWeight: 500, overflowWrap: "anywhere" }}>{SES.user.email || ""}</span>{/@privaterelay\.appleid\.com$/i.test(SES.user.email || "") ? <span className="small" style={{ lineHeight: 1.45 }}>Apple hides your real email. We write to this address and Apple forwards it to you.</span> : null}<div className="row" style={{ gap: 8, flexWrap: "wrap" }}><button className="btn ghost" data-act="auth-change-pw">Change password</button><button className="btn ghost" data-act="sign-out">Log out</button></div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap", borderTop: "1px solid var(--line)", paddingTop: 10 }}><button className="btn ghost" data-act="export-data"><Ico n="download" s={17} /> Download our data</button><button className="btn ghost" data-act="ai-toggle" aria-pressed={aiConsent() === true}>Hey Tribe AI: {aiConsent() === true ? "On" : "Off"}</button>{isParent() ? <button className="small" data-act="close-family" style={linkStyle}>Delete this family</button> : null}<button className="small" data-act="delete-account" style={linkStyle}>Delete my account</button></div></div></> : null}
  </>;
}
