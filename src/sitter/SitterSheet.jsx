"use client";
// The care sheet a family shares with a sitter: kids, allergies, medicine, bedtime, who to call and house notes.
import { Fragment, useEffect, useState } from "react";
import { Face } from "../tribe/ui.jsx";

const fmtT = hhmm => { const [h0, m] = String(hhmm || "").split(":").map(Number); if (isNaN(h0)) return ""; const ap = h0 >= 12 ? "pm" : "am", h = h0 % 12 || 12; return h + (m ? ":" + String(m).padStart(2, "0") : "") + ap; };
const Ico = ({ d }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
const PILL = '<path d="M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7z"/><path d="M7 7l7 7"/>', MOON = '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', PHONE = '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>';
const Logo = () => <a className="logo" href="/"><svg width="26" height="27" viewBox="12 10 76 78" aria-hidden="true"><rect x="14" y="20" width="72" height="66" rx="14" fill="none" stroke="#5E8C7A" strokeWidth="6" /><path d="M14 34 A14 14 0 0 1 28 20 H72 A14 14 0 0 1 86 34 V40 H14 Z" fill="#5E8C7A" /><path d="M34 12 V26 M66 12 V26" fill="none" stroke="#5E8C7A" strokeWidth="6" strokeLinecap="round" /><path transform="translate(50 60) scale(0.95)" d="M0 16 C-14 7 -18 0 -15 -6 C-12 -12 -4 -11 0 -5 C4 -11 12 -12 15 -6 C18 0 14 7 0 16 Z" fill="#173029" /></svg><span className="ht-word">Hey Tribe</span></a>;
const ROLE = { emergency: "Emergency", doctor: "Doctor", family: "Family", sitter: "Sitter" };

function load() {
  const CFG = window.HEYTRIBE || {};
  const t = new URLSearchParams(location.search).get("t") || "";
  return fetch(CFG.supabaseUrl + "/rest/v1/rpc/sitter_sheet", { method: "POST", headers: { apikey: CFG.supabaseKey || CFG.supabaseAnonKey, "content-type": "application/json" }, body: JSON.stringify({ p_token: t }) })
    .then(r => r.ok ? r.json() : null);
}

export default function SitterSheet() {
  const [st, setSt] = useState({ k: "loading" });
  useEffect(() => {
    const go = () => load().then(d => setSt(d ? { k: "ok", d } : { k: "ended" })).catch(() => setSt({ k: "error" }));
    if (window.HEYTRIBE) go(); else addEventListener("load", go, { once: true });
  }, []);
  useEffect(() => { if (st.k === "ok") document.title = "Care sheet for " + st.d.tribe + " | HeyTribe"; }, [st]);
  if (st.k === "loading") return <main id="m"><p className="sub">Loading…</p></main>;
  if (st.k === "ended") return <main id="m"><div className="top"><Logo /></div><div className="empty"><p className="hand">this link has ended</p><p className="sub">Ask the family for a new sitter link.</p></div></main>;
  if (st.k === "error") return <main id="m"><div className="top"><Logo /></div><div className="empty"><p className="hand">can't load right now</p><p className="sub">Check your connection and refresh. Still stuck? <a href="/contact.html" style={{ color: "var(--sage-ink)", fontWeight: 600 }}>Contact HeyTribe</a>.</p></div></main>;
  const d = st.d;
  const kids = (d.members || []).filter(m => m.style === "kid" || m.style === "baby").sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  const until = new Date(d.expires_at).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  const today = new Date().toISOString().slice(0, 10);
  const kidCard = m => {
    const al = (d.allergies || []).filter(a => a.member === m.id), meds = (d.meds || []).filter(x => x.member === m.id && (!x.until || x.until >= today));
    const bed = (d.routines || []).filter(r => r.member === m.id && /bed|night|sleep|nap/i.test(r.name || ""));
    return <section key={m.id} className="card"><div className="kid"><Face m={m} size={48} /><h2>{m.name}</h2></div>
      {al.length ? <div className="allergy"><b>Allergic to:</b> {al.map(a => a.title).join(", ")}{al.some(a => a.note) ? <><br /><span style={{ fontSize: 14 }}>{al.map(a => a.note || "").filter(Boolean).join(" · ")}</span></> : null}</div> : null}
      {meds.map((x, i) => <div key={"m" + i} className="row"><span className="ic" style={{ background: "var(--m-blue-bg)", color: "var(--m-blue)" }}><Ico d={PILL} /></span><span><b>{x.name}{x.dose ? " · " + x.dose : ""}</b><small>{(x.times || []).map(fmtT).join(", ")}{x.note ? " · " + x.note : ""}</small></span></div>)}
      {bed.map((r, i) => <div key={"b" + i} className="row"><span className="ic" style={{ background: "var(--m-olive-bg)", color: "var(--m-olive)" }}><Ico d={MOON} /></span><span><b>{r.name}{r.time ? " at " + fmtT(r.time) : ""}</b><small>{(r.steps || []).map(s => s.text).join(" → ")}</small></span></div>)}
      {!al.length && !meds.length && !bed.length ? <p className="sub" style={{ marginTop: 10 }}>No allergies, medicine or bedtime routine listed.</p> : null}</section>;
  };
  const order = { emergency: 0, doctor: 1, family: 2, sitter: 3 };
  const contacts = (d.contacts || []).slice().sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9));
  const i = d.info || {};
  return <main id="m">
    <div className="top"><Logo /><button onClick={() => print()} style={{ border: "1px solid var(--line)", background: "var(--surface)", borderRadius: 999, padding: "8px 14px", font: "inherit", fontWeight: 600, cursor: "pointer" }}>Print</button></div>
    <h1>Care sheet for {d.tribe}</h1><p className="sub">Shared by the family. This link works until {until}.</p>
    {kids.length ? kids.map(kidCard) : <section className="card"><p className="sub">No kids listed yet.</p></section>}
    {contacts.length ? <section className="card"><span className="eyebrow">Who to call</span>{contacts.map((c, n) => <div key={n} className="row"><span className="ic" style={{ background: "var(--sage-soft)", color: "var(--sage-ink)" }}><Ico d={PHONE} /></span><span><b>{c.name}</b><small>{c.note || ROLE[c.role] || ""}</small></span>{c.phone ? <a className="call" href={"tel:" + String(c.phone).replace(/[^0-9+]/g, "")}>{c.phone}</a> : null}</div>)}<div className="row"><span className="ic" style={{ background: "var(--m-rose-bg)", color: "var(--rose-ink)" }}><Ico d={PHONE} /></span><span><b>Emergency</b><small>Police, fire, ambulance</small></span><a className="call" href="tel:911">911</a></div></section> : null}
    {i.address || i.wifi || i.rules || i.notes ? <section className="card info"><span className="eyebrow">The house</span><dl>{[["Address", i.address], ["Wi-Fi", i.wifi], ["House rules", i.rules], ["Good to know", i.notes]].filter(x => x[1]).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl></section> : null}
    <p className="foot">Made with <a href="/">HeyTribe</a>, the calm family planner. Problem with this page? <a href="/contact.html">Contact HeyTribe</a>.</p>
  </main>;
}
