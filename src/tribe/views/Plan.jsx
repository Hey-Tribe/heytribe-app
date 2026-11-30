// Calendar, chores, routines, lists and the dinner menu.
import { S, G, UI, mem, memName, sorted, todayKey, nowMin, dowIdx, fmtT, ymd, addDays, monday, fromYmd, fromHHMM,
  MONTHS, DOW, DOW_LONG, dl, okColor, pickWho } from "../core.js";
import { Ico, Mark, Face, WhoFace, PageHead, AddBtn, PersonChips, StrikeIf, Tick } from "../ui.jsx";
import { eventsOn, conflictFor, custodyOn, custodyLine } from "../logic.js";
import { isDesk, deskWidth, Masonry } from "../desk.jsx";

/* ---------- calendar ---------- */
const H0 = 7, H1 = 21, PX = 40;
export function Calendar() {
  const base = addDays(monday(new Date()), UI.calWeek * 7), sel = UI.calDay, key = todayKey();
  const lanes = sorted(S.members), n = lanes.length || 1;
  const days = [...Array(7)].map((_, i) => addDays(base, i)).map(dd => {
    const k = ymd(dd), evs = eventsOn(k), cols = [...new Set(evs.map(e => e.member === "all" ? "sage" : okColor(mem(e.member)?.color)))].slice(0, 3), w = custodyOn(k);
    return <button key={k} className={`day ${k === sel ? "on" : ""} ${k === key ? "today" : ""}`} data-act="calday" data-day={k} aria-label={`${DOW_LONG[dowIdx(dd)]} ${dd.getDate()}`}><span className="small" style={{ fontSize: 11 }} data-no-tr="">{dl(dowIdx(dd))}</span><span className="n">{dd.getDate()}</span><span className="dots">{cols.map(c => <i key={c} style={{ background: `var(--m-${c})` }}></i>)}</span>{w ? <span className="cus" style={{ background: `var(--m-${okColor(mem(w)?.color)})` }} title={"With " + memName(w)}></span> : null}</button>;
  });
  const sd = fromYmd(sel), evs = eventsOn(sel);
  const laneW = `((100% - 38px) / ${n})`;
  const grid = [];
  for (let h = H0; h <= H1; h++) grid.push(<div key={"l" + h} className="hourline" style={{ top: (h - H0) * PX }}></div>, <div key={"t" + h} className="hourlbl" style={{ top: (h - H0) * PX - 8 }}>{fmtT(h * 60)}</div>);
  const blocks = [];
  const alld = evs.filter(e => e.allDay);
  evs.filter(e => !e.allDay).forEach(e => {
    if (e.end / 60 <= H0 || e.start / 60 >= H1) return;
    const top = Math.max(0, (e.start / 60 - H0) * PX) + 1, h = Math.max(24, ((Math.min(e.end, H1 * 60) - Math.max(e.start, H0 * 60)) / 60) * PX - 3);
    if (e.member === "all") { blocks.push(<button key={e.id} className="blk all" data-act="event" data-id={e.id} data-day={sel} style={{ left: 38, right: 0, top, height: h, zIndex: 2 }}><span>{e.title} · <span>everyone</span></span><span className="hand" style={{ fontSize: 15 }}>{fmtT(e.start)}</span></button>); return; }
    const li = Math.max(0, lanes.findIndex(m => m.id === e.member)), c = okColor(mem(e.member)?.color), cf = conflictFor(e, sel);
    blocks.push(<button key={e.id} className="blk" data-act="event" data-id={e.id} data-day={sel} style={{ left: `calc(38px + ${laneW} * ${li})`, width: `calc(${laneW} - 4px)`, top, height: h, background: `color-mix(in srgb, var(--m-${c}) 18%, var(--surface))`, borderColor: `var(--m-${c})` }}>{e.title}{h > 40 ? <span className="s">{fmtT(e.start)}{e.driver ? " · " + memName(e.driver) : ""}</span> : null}{cf ? <span className="warn">{memName(e.driver)} is busy!</span> : null}</button>);
  });
  if (sel === key) { const nm = nowMin() / 60; if (nm > H0 && nm < H1) blocks.push(<div key="now" aria-hidden="true" style={{ position: "absolute", left: 32, right: 0, top: (nm - H0) * PX, display: "flex", alignItems: "center", zIndex: 3, pointerEvents: "none" }}><span style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--rose)" }}></span><span style={{ flex: 1, height: 1.5, background: "var(--rose)" }}></span></div>); }
  const early = evs.filter(e => !e.allDay && (e.end / 60 <= H0 || e.start / 60 >= H1));
  return <>
    <div className="between" style={{ flexWrap: "wrap", gap: "10px 12px" }}><h1 className="title" style={{ whiteSpace: "nowrap" }}>{MONTHS[sd.getMonth()]} {sd.getDate()}</h1>
      <div className="row" style={{ gap: 8, marginLeft: "auto" }}>{G.TRIBE !== "SAMPLE" && G.SESSION ? <button className="iconbtn" data-act="cal-sub" aria-label="Add to Google, Apple or Outlook calendar" title="Add to your phone's calendar"><Ico n="link" s={18} /></button> : null}{S.members.length > 1 ? <button className="iconbtn" data-act="custody" aria-label="Co-parenting schedule" title="Co-parenting schedule"><Ico n="users" s={18} /></button> : null}<button className="iconbtn" data-act="calweek" data-dir="-1" aria-label="Previous week"><Ico n="back" s={18} sw={2} /></button><button className="iconbtn" data-act="calweek" data-dir="1" aria-label="Next week"><Ico n="fwd" s={18} sw={2} /></button><button className="iconbtn solid" data-act="event-new" data-day={sel} aria-label="Add a plan"><Ico n="plus" s={20} sw={2.2} /></button></div></div>
    <div className="week" style={{ marginTop: 14 }}>{days}</div>
    {custodyOn(sel) ? <p className="small" style={{ margin: "10px 2px 0", fontSize: 13.5 }}>{custodyLine(sel)}</p> : null}
    {alld.length ? <div className="alld">{alld.map(e => { const c = e.member === "all" ? "sage" : okColor(mem(e.member)?.color); return <button key={e.id} className="alld-i" data-act="event" data-id={e.id} data-day={sel} style={{ background: `color-mix(in srgb, var(--m-${c}) 18%, var(--surface))`, borderColor: `var(--m-${c})` }}><span className="eyebrow" style={{ fontSize: 10 }}>{e.endDate ? "Multi-day" : "All day"}</span><b>{e.title}</b><WhoFace id={e.member} size={22} /></button>; })}</div> : null}
    <div className="lanehead" style={{ gridTemplateColumns: `repeat(${n},minmax(0,1fr))`, marginTop: 16, marginBottom: 10 }}>{lanes.map(m => <div key={m.id} className="col" style={{ alignItems: "center", gap: 3, minWidth: 0 }}><Face m={m} size={30} /><span style={{ fontSize: 11, fontWeight: 500, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span></div>)}</div>
    <div className="lanes" style={{ height: (H1 - H0) * PX }}>{grid}{blocks}</div>
    {early.length ? <div className="col" style={{ gap: 6, marginTop: 12 }}><span className="eyebrow">Outside these hours</span>{early.map(e => <button key={e.id} className="hu" data-act="event" data-id={e.id} data-day={sel}><span className="tabular small">{fmtT(e.start)}</span><span className="grow">{e.title}</span><WhoFace id={e.member} size={24} /></button>)}</div> : null}
    {evs.length ? null : <p className="hand" style={{ textAlign: "center", fontSize: 15, color: "var(--sage-ink)", marginTop: 12 }}>nothing planned. Tap + to add</p>}
  </>;
}

/* ---------- chores ---------- */
export function Chores() {
  const people = sorted(S.members).filter(m => m.style !== "baby");
  if (!UI.choreMember || !mem(UI.choreMember)) UI.choreMember = (people.find(m => m.style === "kid") || people[0])?.id;
  const m = mem(UI.choreMember), base = monday(new Date()), tIdx = dowIdx(new Date());
  const list = S.chores.filter(c => c.member === UI.choreMember);
  let stars = 0;
  const rows = list.map(c => {
    const days = c.days || [0, 1, 2, 3, 4, 5, 6];
    const cells = [...Array(7)].map((_, i) => {
      const k = ymd(addDays(base, i)), on = days.includes(i), done = !!(c.done && c.done[k]);
      if (done) stars++;
      if (!on) return <td key={i}><span className="stamp off" role="img" aria-label="Not scheduled">·</span></td>;
      if (done) return <td key={i}><button className="stamp done" data-act="stamp" data-id={c.id} data-day={k} aria-label={`${c.title} ${DOW[i]}: done`}><Ico n="star" s={16} sw={2} /></button></td>;
      if (i > tIdx) return <td key={i}><span className="stamp" role="img" style={{ border: "1.5px solid var(--line)" }} aria-label="Upcoming"></span></td>;
      if (i === tIdx) return <td key={i}><button className="stamp todo" data-act="stamp" data-id={c.id} data-day={k} aria-label={`${c.title} today: tap when done`}>today</button></td>;
      return <td key={i}><button className="stamp miss" data-act="stamp" data-id={c.id} data-day={k} aria-label={`${c.title} ${DOW[i]}: missed`}></button></td>;
    });
    return <tr key={c.id}><td className="name"><button data-act="chore-edit" data-id={c.id} style={{ textAlign: "left" }}>{c.title}</button></td>{cells}</tr>;
  });
  const goal = Math.max(1, Number(m?.goal) || 20), level = Math.min(1, stars / goal), liquidTop = 112 - level * 92;
  const jar = <svg width="92" height="114" viewBox="0 0 96 118" aria-hidden="true"><rect x="22" y="2" width="52" height="12" rx="4" style={{ fill: "var(--ink)" }} /><path d="M18 16 H78 Q86 16 86 26 V104 Q86 114 76 114 H20 Q10 114 10 104 V26 Q10 16 18 16Z" style={{ fill: "var(--surface)", stroke: "var(--ink)" }} strokeWidth="2.5" />{level > 0 ? <path d={`M12 ${liquidTop} Q30 ${liquidTop - 6} 48 ${liquidTop} T84 ${liquidTop - 2} V104 Q84 112 76 112 H20 Q12 112 12 104Z`} style={{ fill: "var(--rose)" }} opacity=".85" /> : null}{[...Array(Math.min(stars, 12))].map((_, i) => <circle key={i} cx={22 + (i * 17) % 56} cy={104 - Math.floor(i / 4) * 12} r="4.5" fill="#fff" opacity=".55" />)}</svg>;
  const cheer = level >= 1 ? `you did it, ${m?.name}!` : level >= .75 ? `almost there, ${m?.name}!` : level > 0 ? "keep stamping" : "first star today?";
  return <>
    <PageHead title="Chore chart" actions={<AddBtn data-act="chore-new" label="Add a chore" />} />
    <PersonChips sel={UI.choreMember} act="chore-who" list={people} />
    {list.length ? <div style={{ overflowX: "auto", marginTop: 16 }}><table className="chart"><thead><tr><th style={{ width: "30%" }}></th>{DOW.map((d, i) => <th key={i} className={i === tIdx ? "today" : ""} data-no-tr="">{dl(i)}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>
      : <div className="empty" style={{ marginTop: 16 }}><span className="hand">no chores for {m?.name || "them"} yet</span>Tap + to give them a job and start stamping.</div>}
    <div className="paper jar" style={{ marginTop: 20 }}>{jar}
      <div className="col grow"><span className="eyebrow">Saving up for</span>
        <span className="serif" style={{ fontSize: 23, lineHeight: 1.1, marginTop: 4 }}>{m?.reward || "Pick a reward"}</span>
        <span style={{ fontSize: 14, marginTop: 8 }} className="tabular"><b style={{ fontWeight: 600 }}>{stars}</b> of {goal} stars this week</span>
        <span className="hand" style={{ color: "var(--rose-ink)", fontSize: 15 }}>{cheer}</span>
        <button className="small" data-act="reward" style={{ textAlign: "left", textDecoration: "underline", textUnderlineOffset: 3, marginTop: 2 }}>Change reward</button>
      </div>
    </div>
  </>;
}

/* ---------- routines ---------- */
export function Routines() {
  const pool = sorted(S.members).filter(m => m.style !== "baby" || S.routines.some(r => r.member === m.id));
  const who = pickWho(pool, (S.members.find(m => m.style === "kid") || {}).id), k = todayKey();
  const list = S.routines.filter(r => r.member === who).sort((a, b) => fromHHMM(a.time) - fromHHMM(b.time));
  const cards = list.map(r => {
    const steps = r.steps || [], done = (r.done && r.done[k]) || {}, n = steps.filter(s => done[s.id]).length;
    return <div key={r.id} className="paper" style={{ padding: "16px 18px" }}>
      <div className="between"><button data-act="ent-edit" data-kind="routine" data-id={r.id} className="col" style={{ textAlign: "left", minWidth: 0 }}><span className="serif" style={{ fontSize: 22 }}>{r.name}</span><span className="small">{r.time ? "Starts " + fmtT(fromHHMM(r.time)) + " · " : ""}tap to edit</span></button><span className={`tag ${n === steps.length && steps.length ? "" : "muted"} tabular`}>{n}/{steps.length}</span></div>
      <span className="meter" style={{ margin: "10px 0 4px" }}><i style={{ width: (steps.length ? n / steps.length * 100 : 0) + "%" }}></i></span>
      {steps.map(s => <button key={s.id} className="lrow" data-act="rstep" data-id={r.id} data-step={s.id} aria-pressed={!!done[s.id]}><span className={"box " + (done[s.id] ? "on" : "")}>{done[s.id] ? <Tick /> : null}</span><span className="grow" style={{ fontSize: 16 }}><StrikeIf on={done[s.id]} t={s.text} /></span></button>)}
      {n === steps.length && steps.length ? <p className="hand" style={{ fontSize: 15, color: "var(--sage-ink)", margin: "8px 0 0" }}>all done, nice work!</p> : null}
    </div>;
  });
  const deskGrid = isDesk() && cards.length > 1;
  return <>
    <PageHead title="Routines" actions={<AddBtn data-act="ent-new" data-kind="routine" data-who={who || ""} label="Add a routine" />} />
    <PersonChips sel={who} act="who" list={pool} />
    <div className={"col" + (deskGrid ? " cardgrid" : "")} style={{ gap: 12, marginTop: 16 }}>{cards.length ? cards : <div className="empty"><span className="hand">no routines yet</span>Add a morning or bedtime checklist. Kids can tick steps off in Kid view.</div>}</div>
    {who && mem(who) && mem(who).style === "kid" ? <button className="btn ghost" data-act="kid-go" data-id={who} style={{ width: "100%", marginTop: 14 }}><Ico n="smile" s={18} /> Open {mem(who).name}'s kid view</button> : null}
  </>;
}

/* ---------- lists ---------- */
export const SECTIONS = [
  ["produce", /avocado|banana|apple|cilantro|lettuce|tomato|onion|lime|lemon|berr|potato|carrot|pepper|spinach|fruit|veg|garlic|cucumber|grape|orange|mango|plantain|corn\b/i],
  ["dairy", /milk|egg|cheese|yogurt|yoghurt|butter|cream/i],
  ["bakery", /bread|tortilla|bagel|bun\b|buns|roll|pita|muffin/i],
  ["meat & fish", /chicken|beef|pork|fish|turkey|salmon|bacon|sausage|shrimp|steak|ham\b/i],
  ["pantry", /rice|bean|pasta|flour|sugar|oil|cereal|coffee|salt|sauce|can\b|cans|oat|honey|spice|salsa|chips|snack|cracker|tea\b/i],
  ["baby", /diaper|wipe|formula|puffs|baby|pacifier/i],
  ["household", /paper|soap|detergent|towel|trash|foil|sponge|bleach|batter|bulb|toilet/i],
  ["pharmacy", /vitamin|tylenol|ibuprofen|bandage|medicine|prescription|toothpaste|shampoo/i]
];
export const sectionFor = t => (SECTIONS.find(([, r]) => r.test(t)) || ["other"])[0];
export function listNames() { return [...new Set(["Groceries", "Costco", "Pharmacy", ...S.items.map(i => i.list || "Groceries")])]; }
export function Lists() {
  const names = listNames(); if (!names.includes(UI.list)) UI.list = "Groceries";
  const items = S.items.filter(i => (i.list || "Groceries") === UI.list);
  const order = [...SECTIONS.map(s => s[0]), "other"];
  const groups = order.map(s => [s, items.filter(i => (i.section || sectionFor(i.text)) === s).sort((a, b) => (a.checked - b.checked) || ((a.at || 0) - (b.at || 0)))]).filter(([, a]) => a.length);
  const checked = items.filter(i => i.checked).length;
  const contributors = [...new Set(items.map(i => i.by))].map(mem).filter(Boolean).slice(0, 4);
  const blocks = groups.map(([s, arr]) => [<div key={"s" + s} className="sec">{s}</div>, ...arr.map(i => <button key={i.id} className="item" data-act="item" data-id={i.id} aria-pressed={i.checked ? "true" : "false"}><span className={"box " + (i.checked ? "on" : "")}>{i.checked ? <Tick /> : null}</span><span className="txt"><StrikeIf on={i.checked} t={i.text} /></span><Face m={mem(i.by)} size={24} /></button>)]);
  // desktop: the store sections spread over balanced columns
  const n = isDesk() ? Math.max(1, Math.min(3, Math.floor((deskWidth() + 24) / 440))) : 1;
  const body = !blocks.length ? <><div className="sec" style={{ color: "var(--faint)" }}>all clear</div><div className="small" style={{ height: 38, lineHeight: "44px" }}>Type above to add the first thing.</div></>
    : n >= 2 && blocks.length >= 2 ? <Masonry key={UI.list + n + blocks.length} groups={blocks} n={n} groupClass="lgrp" /> : n >= 2 ? blocks.map((b, i) => <div className="lgrp" key={i}>{b}</div>) : blocks;
  return <>
    <div className="between"><h1 className="title">The list</h1><span className="faces">{contributors.map(m => <Face key={m.id} m={m} size={30} />)}</span></div>
    <div className="tabs" style={{ marginTop: 16 }}>{names.map(nm => { const c = S.items.filter(i => (i.list || "Groceries") === nm && !i.checked).length; return <button key={nm} className={"ltab " + (nm === UI.list ? "on" : "")} data-act="list" data-name={nm}>{nm}{c ? <> <span className="small tabular">{c}</span></> : null}</button>; })}<button className="ltab" data-act="list-new" aria-label="New list">+</button></div>
    <div className="pad">
      <form data-form="item"><input id="new-item" name="text" autoComplete="off" placeholder={`Add to ${UI.list}…`} aria-label={`Add an item to ${UI.list}`} maxLength={80} /><button aria-label="Add item" style={{ color: "var(--sage-ink)" }}><Ico n="plus" s={22} sw={2.2} /></button></form>
      {body}
    </div>
    {checked ? <div className="between" style={{ marginTop: 14 }}><span className="small">{checked} checked off</span><button className="btn ghost" data-act="clear-checked" style={{ minHeight: 40 }}>Clear checked</button></div> : null}
  </>;
}

/* ---------- dinner menu ---------- */
export function Menu() {
  const base = addDays(monday(new Date()), UI.mealWeek * 7), key = todayKey(), end = addDays(base, 6);
  const rows = [...Array(7)].map((_, i) => { const d = addDays(base, i), k = ymd(d), dish = S.meals[k]?.dish;
    return <button key={k} className={"mrow " + (k === key ? "today" : "")} data-act="meal" data-day={k}><span className="eyebrow" style={{ width: 34, flexShrink: 0, ...(k === key ? { color: "var(--sage-ink)" } : {}) }}>{DOW[i]}</span><span className={"dish " + (dish ? "" : "none")}>{dish || "Add a dinner"}</span><span className="lead"></span><span className="small tabular">{d.getDate()}</span></button>; });
  const planned = [...Array(7)].filter((_, i) => S.meals[ymd(addDays(base, i))]?.dish).length;
  return <>
    <PageHead title="Dinner menu" actions={<><button className="iconbtn" data-act="mealweek" data-dir="-1" aria-label="Previous week"><Ico n="back" s={18} sw={2} /></button><button className="iconbtn" data-act="mealweek" data-dir="1" aria-label="Next week"><Ico n="fwd" s={18} sw={2} /></button></>} />
    <div className="paper menu" style={{ marginTop: 14 }}>
      <div className="col" style={{ alignItems: "center", textAlign: "center" }}><Mark w={26} />
        <span className="eyebrow" style={{ marginTop: 10 }}>{MONTHS[base.getMonth()].slice(0, 3)} {base.getDate()} – {MONTHS[end.getMonth()].slice(0, 3)} {end.getDate()}</span>
        <h2 className="serif" style={{ fontSize: 24, margin: "4px 0 0" }}>This week's dinners</h2></div>
      <div className="col" style={{ marginTop: 12 }}>{rows}</div>
    </div>
    <p className="hand" style={{ color: "var(--muted)", margin: "14px 0 0 8px" }}>{planned === 7 ? "every night is covered" : planned ? `${7 - planned} ${7 - planned === 1 ? "night" : "nights"} still open` : "tap a night to plan dinner"}</p>
  </>;
}
