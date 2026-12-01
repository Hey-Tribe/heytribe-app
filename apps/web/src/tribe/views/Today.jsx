// Today: the morning briefing, what needs attention, countdowns, today's plans, the fridge and the at-a-glance cards.
import { S, G, UI, mem, meId, memName, sorted, todayKey, nowMin, dowIdx, fmtT, fmtDay, rel, ymd, addDays, fromYmd, fromHHMM,
  MONTHS, DOW, DOW_LONG, babyMember, hash } from "../core.js";
import { Ico, Mark, Face, WhoFace } from "../ui.jsx";
import { eventsOn, countdownsUpcoming, custodyOn, custodyLine, headsUp, headsUpAccess, layoutOf, limited, medActive, billState } from "../logic.js";
import { SetupCard, AnnCard, CountdownRow } from "../cards.jsx";
import { isDesk } from "../desk.jsx";

export function babyEntries() { return (S.baby[todayKey()]?.entries || []).filter(e => e && ["feed", "sleep", "diaper"].includes(e.kind)); }
export function babyLastFed() { const feeds = babyEntries().filter(e => e.kind === "feed").sort((a, b) => b.at - a.at); if (!feeds.length) return "No feeds yet today"; const ago = Math.max(0, nowMin() - feeds[0].at); return ago < 60 ? `Fed ${ago}m ago` : `Fed ${Math.floor(ago / 60)}h ${ago % 60}m ago`; }

const Sect = ({ k, tone, icon, title, action, full, children }) => (
  <section data-k={k} className={"dsec " + (tone ? "t-" + tone : "plain") + (full ? " dk-full" : "")}><div className="dsec-h"><span className="dsec-i"><Ico n={icon} s={17} sw={2} /></span><h2>{title}</h2>{action || null}</div>{children}</section>
);
const SAct = ({ label, ...attrs }) => <button className="dsec-a" {...attrs}>+ {label}</button>;

export function Today() {
  const d = new Date(), key = todayKey(), me = mem(meId()), now = nowMin();
  const evs = eventsOn(key), next = evs.find(e => !e.allDay && e.end > now);
  const groceries = S.items.filter(i => !i.checked && (i.list || "Groceries") === "Groceries");
  const due = S.chores.filter(c => (c.days || [0, 1, 2, 3, 4, 5, 6]).includes(dowIdx(d)));
  const doneCount = due.filter(c => c.done && c.done[key]).length;
  const hr = d.getHours(), hi = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  const cdToday = countdownsUpcoming().filter(x => x.n === 0);
  const brief = <>
    {cdToday.length ? <><b style={{ fontWeight: 600 }}>Today's the day: {cdToday.map(x => x.c.title).join(", ")}!</b> </> : null}
    {evs.length ? `${evs.length} ${evs.length === 1 ? "plan" : "plans"} today.` : "Nothing on the calendar today."}
    {next ? <> Next up: <b style={{ fontWeight: 600 }}>{next.title}</b> at {fmtT(next.start)}{next.member && next.member !== "all" ? " with " + memName(next.member) : ""}{next.driver ? ", " + memName(next.driver) + " driving" : ""}.</> : evs.length ? " That's everything for today." : null}
    {S.meals[key]?.dish ? <> <span>Dinner is</span> <b style={{ fontWeight: 600 }}>{S.meals[key].dish}</b>.</> : null}
    {custodyOn(key) ? " " + custodyLine(key) : null}
  </>;
  const hu = [...headsUpAccess(), ...headsUp()];
  const tl = []; let nowPlaced = false;
  const nowRow = i => <div key={"now" + i} className="nowline" aria-hidden="true"><i></i><b></b><span>now</span></div>;
  evs.forEach(e => {
    if (!nowPlaced && !e.allDay && e.start > now) { tl.push(nowRow(0)); nowPlaced = true; }
    const sub = [e.member === "all" ? "Everyone" : memName(e.member), e.driver ? memName(e.driver) + " drives" : "", e.place || ""].filter(Boolean).join(" · ");
    tl.push(<button key={e.id} className={"tl " + (e.end <= now ? "past" : "")} data-act="event" data-id={e.id} data-day={key}><span className="t tabular">{e.allDay ? "All day" : fmtT(e.start)}</span><span className="d"></span><span className="col grow" style={{ gap: 2 }}><span className="name" style={{ fontSize: 16, fontWeight: 500 }}>{e.title}{e.repeat ? <> <span style={{ color: "var(--faint)" }}><Ico n="repeat" s={13} sw={2} /></span></> : null}</span><span className="small">{sub}</span></span><WhoFace id={e.member} size={30} /></button>);
  });
  if (evs.length && !nowPlaced) tl.push(nowRow(1));
  const L = layoutOf(), desk = isDesk();
  const showAttn = hu.length && !limited() && !L.hidden.includes("attention"), showPlans = !L.hidden.includes("plans");
  const full = desk ? (showPlans && !showAttn ? "plans" : showAttn && !showPlans ? "attention" : null) : null;
  const SEC = {
    attention: () => hu.length && !limited() ? <Sect k="attention" full={full === "attention"} tone="rose" icon="bell" title="Needs attention" action={<span className="small">{hu.length}</span>}><div className="attn">{hu.slice(0, UI.allAttn ? 99 : 4).map((h, i) => <div key={i} className="attn-r"><span className="dot" style={{ background: `var(--${h.tone})` }}></span><span className="grow">{h.text}</span></div>)}{hu.length > 4 && !UI.allAttn ? <button className="attn-more" data-act="attn-all">Show {hu.length - 4} more</button> : null}</div></Sect> : null,
    countdowns: () => <Sect k="countdowns" tone="" icon="clock" title="Counting down" action={<SAct data-act="ent-new" data-kind="countdown" label="Add" />}><CountdownRow /></Sect>,
    plans: () => <Sect k="plans" full={full === "plans"} tone="blue" icon="cal" title="Today's plans" action={<SAct data-act="event-new" data-day={key} label="Add" />}>{evs.length ? <div className="timeline">{tl}</div> : <div className="empty"><span className="hand">a clear day</span>Add a plan, or tell Hey Tribe what's coming up.</div>}</Sect>,
    fridge: () => <Sect k="fridge" tone="sage" icon="note" title="On the fridge" action={<SAct data-act="note-new" label="Note" />}><FridgeBoard /></Sect>,
    glance: () => { const g = glance(key, due, doneCount, groceries, L.panels); return g ? <Sect k="glance" tone="sand" icon="grid" title="At a glance">{g}</Sect> : null; }
  };
  const shown = L.order.filter(k => !L.hidden.includes(k)).map(k => [k, SEC[k]()]).filter(x => x[1]);
  // desktop: countdowns across the top, plans beside what needs attention, then glance and the fridge
  const order = desk ? ["countdowns", "plans", "attention", "glance", "fridge"] : null;
  const list = desk ? order.map(k => shown.find(x => x[0] === k)).filter(Boolean) : shown;
  const dash = <div className={"dash" + (desk ? " dk" : "")}>{list.map(([k, el]) => <Keyed key={k}>{el}</Keyed>)}</div>;
  return <>
    <div className="between" style={{ alignItems: "flex-end" }}>
      <div><div className="eyebrow"><span>{S.tribe?.name || ""}</span> · <span>{MONTHS[d.getMonth()].slice(0, 3)} {d.getDate()}</span></div><h1 className="title" style={{ fontSize: 44, marginTop: 4 }}>{DOW_LONG[dowIdx(d)]}</h1></div>
      <div className="row" style={{ gap: 10 }}><button className="iconbtn" data-act="search" aria-label="Search everything"><Ico n="search" s={19} sw={2} /></button><button data-go="family" aria-label="Family and settings"><Face m={me} size={46} /></button></div>
    </div>
    <SetupCard />
    <AnnCard />
    {L.brief && !limited() ? <div className="brief" style={{ marginTop: 18 }}>
      <div className="hi">{hi}, {me?.name || "there"}</div>
      <div style={{ fontSize: 15, lineHeight: 1.5, marginTop: 6 }}>{brief}</div>
      <button className="row" data-act="ht" style={{ gap: 6, marginTop: 10 }}><Mark w={16} /><span className="small" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Tell Hey Tribe something</span></button>
    </div> : null}
    {dash}<button className="custbtn" data-act="layout"><Ico n="sliders" s={17} sw={2} /> Customize this screen</button>
  </>;
}
const Keyed = ({ children }) => children;

function glance(key, due, doneCount, groceries, hiddenPanels = []) {
  const Panel = ({ tone, ic, title, big, body, wide }) => <div className={"gp " + (wide ? "wide" : "")}><div className="gp-h"><span className="ic" style={{ background: `var(--m-${tone}-bg)`, color: `var(--m-${tone})` }}><Ico n={ic} s={16} /></span><span>{title}</span></div>{big ? <div className="gp-big">{big}</div> : null}{body || null}</div>;
  const Li = ({ a, b, done }) => <div className={"gp-li " + (done ? "done" : "")}><span className="grow">{a}</span>{b ? <span className="small tabular">{b}</span> : null}</div>;
  // chores per person
  const people = sorted(S.members).filter(m => m.style !== "baby");
  const chores = people.map(m => { const mine = due.filter(c => c.member === m.id); if (!mine.length) return null; const dn = mine.filter(c => c.done && c.done[key]).length;
    return <div key={m.id} className="gp-who"><Face m={m} size={24} /><span className="grow" style={{ fontSize: 13.5 }}>{m.name}</span><span className="meter sm"><i style={{ width: Math.round(dn / mine.length * 100) + "%" }}></i></span><span className="small tabular">{dn}/{mine.length}</span></div>; });
  // dinner: tonight + next two days
  const meals = [0, 1, 2].map(i => { const k = ymd(addDays(new Date(), i)); return <Li key={i} a={i === 0 ? <b style={{ fontWeight: 600 }}>Tonight</b> : DOW[dowIdx(fromYmd(k))]} b={S.meals[k]?.dish || "not planned"} />; });
  // meds
  const doses = []; S.meds.forEach(m => { if (!medActive(m, key)) return; (m.times || []).forEach(t => doses.push({ m, t, given: !!(m.log && m.log[key] && m.log[key][t]) })); });
  doses.sort((a, b) => fromHHMM(a.t) - fromHHMM(b.t));
  const given = doses.filter(x => x.given).length;
  // bills
  const bills = S.home.filter(b => b.kind === "bill").map(b => ({ b, st: billState(b) })).filter(x => !x.st.paid).sort((a, b) => a.st.days - b.st.days);
  // routines
  let st = 0, sd = 0; S.routines.forEach(r => { const dn = (r.done && r.done[key]) || {}; (r.steps || []).forEach(s => { st++; if (dn[s.id]) sd++; }); });
  const slips = S.school.filter(x => x.kind === "slip" && !x.done);
  const bb = babyMember();
  const out = [
    ["chores", () => ({ tone: "rose", ic: "check", title: "Chores", big: <>{doneCount}<small> of {due.length} done</small></>, body: chores, wide: true })],
    ["dinner", () => ({ tone: "sand", ic: "pot", title: "Dinner", body: meals })],
    ["groceries", () => ({ tone: "sage", ic: "cart", title: "Groceries", big: <>{groceries.length}<small> {groceries.length === 1 ? "item" : "items"}</small></>, body: <>{groceries.slice(0, 3).map(i => <Li key={i.id} a={i.text || i.name || ""} />)}{groceries.length > 3 ? <div className="small" style={{ marginTop: 4 }}>+ {groceries.length - 3} more</div> : null}</> })],
    ["meds", () => doses.length ? { tone: "blue", ic: "heart", title: "Meds today", big: <>{given}<small> of {doses.length} given</small></>, body: doses.slice(0, 3).map((x, i) => <Li key={i} a={`${x.m.name} · ${memName(x.m.member)}`} b={fmtT(fromHHMM(x.t))} done={x.given} />) } : null],
    ["bills", () => bills.length ? { tone: "olive", ic: "dollar", title: "Bills to pay", body: bills.slice(0, 3).map(({ b, st }) => <Li key={b.id} a={b.name} b={st.days < 0 ? "overdue" : rel(st.days)} />) } : null],
    ["routines", () => st ? { tone: "sand", ic: "sun", title: "Routines", big: <>{sd}<small> of {st} steps</small></>, body: <span className="meter"><i style={{ width: Math.round(sd / st * 100) + "%" }}></i></span> } : null],
    ["baby", () => bb ? { tone: "olive", ic: "bottle", title: bb.name, body: <div style={{ fontSize: 14 }}>{babyLastFed()}</div> } : null],
    ["school", () => slips.length ? { tone: "sage", ic: "book", title: "School forms", big: <>{slips.length}<small> to sign</small></>, body: slips.slice(0, 2).map(x => <Li key={x.id} a={x.title} b={x.due ? fmtDay(x.due) : ""} />) } : null]
  ].filter(([k]) => !hiddenPanels.includes(k)).map(([k, f]) => [k, f()]).filter(x => x[1]);
  if (!out.length) return null;
  out[0][1].wide = true;
  if (out.length % 2 === 0) out[out.length - 1][1].wide = true;
  return <div className="glance">{out.map(([k, p]) => <Panel key={k} {...p} />)}</div>;
}

const TONES = ["white", "sage", "rose", "blue", "sand"];
export function FridgeBoard() {
  const meIdv = meId();
  const notes = S.notes.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).map(n => {
    const h = hash(n.id), tone = TONES.includes(n.tone) ? n.tone : "white";
    const pin = h % 2 ? <span className="tape"></span> : <span className="mag" style={{ background: `var(--${["rose", "sage", "blue", "olive"][h % 4]})` }}></span>;
    return <button key={n.id} className="note" data-act="note" data-id={n.id} style={{ background: `var(--note-${tone})` }}>{pin}<span className="t">{n.text}</span><span className="row" style={{ gap: 6 }}><Face m={mem(n.by)} size={22} /><span className="small">{memName(n.by)}</span></span></button>;
  });
  const p = S.poll, total = p ? p.options.reduce((s, o) => s + (o.votes || []).length, 0) : 0;
  const poll = p ? <div className="note" style={{ background: "var(--note-white)", gridColumn: "1 / -1", minHeight: 0 }}><span className="tape"></span>
    <div className="between"><span style={{ fontWeight: 600, fontSize: 15 }}>{p.question}</span><button className="small" data-act="poll-edit" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Edit</button></div>
    {p.options.map((o, i) => { const v = o.votes || [], pct = total ? Math.round(v.length / total * 100) : 0, mine = v.includes(meIdv);
      return <button key={i} className="pollopt" data-act="vote" data-i={i} aria-pressed={mine}><span className="between"><span className="hand" style={{ fontSize: 15, fontWeight: 700 }}>{o.label}{mine ? <> <span style={{ color: "var(--sage-ink)", fontSize: 16 }}>your vote</span></> : null}</span><span className="faces">{v.map(id => <Face key={id} m={mem(id)} size={20} />)}</span></span><span className="meter"><i style={{ width: pct + "%" }}></i></span></button>; })}
  </div> : null;
  return <>
    <div className="statusrow">{sorted(S.members).map(m => <button key={m.id} className="chip" data-act="status" data-id={m.id}><Face m={m} size={26} /><span style={{ fontSize: 12.5 }}><b style={{ fontWeight: 600 }}>{m.name}</b> <span style={{ color: "var(--muted)" }}>{m.status || "—"}</span></span></button>)}</div>
    <div className="fridge" style={{ marginTop: 12 }}>
      <div className="notes">{poll}{notes}</div>
      {!notes.length && !poll ? <div className="empty"><span className="hand">bare fridge</span>Stick up a note, a reminder or a dinner poll.</div> : null}
      <div className="row" style={{ gap: 8, marginTop: 22, justifyContent: "center", flexWrap: "wrap" }}>
        <button className="btn ghost" data-act="note-new">Add note</button>
        <button className="btn ghost" data-act="poll-edit">{p ? "New poll" : "Start a poll"}</button>
      </div>
    </div>
  </>;
}
