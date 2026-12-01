"use client";
// The HeyTribe family app. One React tree draws the side bar, the page, the tab bar, the toast and any open sheet
// from the shared state; render() in core.js redraws it.
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { S, G, UI, subscribe, getVersion, render, closeSheet, mem, meId, groupOf, lastIn, GROUPS } from "./core.js";
import { Ico, Mark, Face } from "./ui.jsx";
import { Loading, Offline, AuthScreen, Welcome, PendingScreen, Setup } from "./auth.jsx";
import { Today } from "./views/Today.jsx";
import { Calendar, Chores, Routines, Lists, Menu } from "./views/Plan.jsx";
import { Baby, Health, School, Sitter, Home, Docs, Trips, Trip, Contacts } from "./views/Home.jsx";
import { Kid, Family } from "./views/Family.jsx";
import { DeskPage } from "./desk.jsx";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./query.js";
import { boot } from "./boot.jsx";
import { onClick, onChange, onSubmit, onKey } from "./actions.jsx";

const VIEWFN = { today: Today, calendar: Calendar, chores: Chores, lists: Lists, menu: Menu, baby: Baby, fridge: Today, routines: Routines, health: Health, school: School, sitter: Sitter, home: Home, docs: Docs, trips: Trips, trip: Trip, contacts: Contacts, kid: Kid, family: Family };
const SIDE_ICON = { calendar: "cal", lists: "cart", menu: "pot", trips: "plane", chores: "check", routines: "sun", school: "book", baby: "bottle", home: "dollar", health: "heart", docs: "file", contacts: "phone", sitter: "shield" };

function GroupBar() {
  const g = groupOf(UI.view), cur = UI.view === "trip" ? "trips" : UI.view;
  return <div className="gbar"><div className="gtabs" role="tablist" aria-label={GROUPS[g].label}>{GROUPS[g].views.map(([v, l]) => <button key={v} className={"gtab " + (cur === v ? "on" : "")} data-go={v} role="tab" aria-selected={cur === v}>{l}</button>)}</div>{g === "kids" ? <button className="gtab kidv" data-act="kid-pick"><Ico n="smile" s={15} sw={2} /> Kid view</button> : null}<button className="gme" data-go="family" aria-label="Family and settings"><Face m={mem(meId())} size={34} /></button></div>;
}
function Nav() {
  const cg = groupOf(UI.view);
  const T = ({ v, ic, l }) => <button className={"tab " + (UI.view === v ? "on" : "")} data-go={v} aria-label={l}><Ico n={ic} s={24} sw={UI.view === v ? 2 : 1.7} /><span>{l}</span></button>;
  const Gt = ({ g }) => <button className={"tab " + (cg === g ? "on" : "")} data-go={lastIn(g)} aria-label={GROUPS[g].label}><Ico n={GROUPS[g].icon} s={24} sw={cg === g ? 2 : 1.7} /><span>{GROUPS[g].label}</span></button>;
  return <><T v="today" ic="sun" l="Today" /><Gt g="plan" /><button className="mic" data-act="ht" aria-label="Hey Tribe"><Mark w={48} /></button><Gt g="kids" /><Gt g="home" /></>;
}
function Side() {
  const me = mem(meId()), cur = UI.view === "trip" ? "trips" : UI.view;
  const Item = ({ v, ic, l }) => <button className={"side-i " + (cur === v ? "on" : "")} data-go={v}><Ico n={ic} s={19} sw={cur === v ? 2.1 : 1.8} /><span>{l}</span></button>;
  const Sec = ({ g }) => <div className="side-g"><span className="side-h">{GROUPS[g].label}</span>{GROUPS[g].views.map(([v, l]) => <Item key={v} v={v} ic={SIDE_ICON[v] || "note"} l={l} />)}{g === "kids" ? <button className="side-i" data-act="kid-pick"><Ico n="smile" s={19} sw={1.8} /><span>Kid view</span></button> : null}</div>;
  return <>
    <div className="side-top"><div className="row" style={{ gap: 8 }}><Mark w={26} /><span className="ht-word" style={{ fontSize: 19 }}>Hey Tribe</span></div>
      <button className="side-tribe" data-go="family"><span className="col" style={{ minWidth: 0, textAlign: "left" }}><b>{S.tribe?.name || "Your tribe"}</b><small>Code {G.TRIBE || ""}</small></span><Ico n="fwd" s={16} sw={2} /></button></div>
    <button className="side-ht" data-act="ht"><Mark w={22} body="#fff" heart="var(--sage)" /><span>Tell Hey Tribe</span></button>
    <button className="side-i" data-act="search" style={{ border: "1px solid var(--line)" }}><Ico n="search" s={18} sw={1.9} /><span className="grow">Search</span><span className="small" style={{ border: "1px solid var(--line)", borderRadius: 6, padding: "0 6px" }}>/</span></button>
    <nav className="side-nav"><Item v="today" ic="sun" l="Today" /><Sec g="plan" /><Sec g="kids" /><Sec g="home" /></nav>
    <button className={"side-me " + (cur === "family" ? "on" : "")} data-go="family"><Face m={me} size={34} /><span className="col" style={{ minWidth: 0, textAlign: "left" }}><b>{me?.name || "You"}</b><small>{G.SESSION?.user?.email || "Family and settings"}</small></span><Ico n="gear" s={18} sw={1.8} /></button>
  </>;
}

function Sheet() {
  const ref = useRef(null), sh = G.sheet;
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const h = el.querySelector("h1,h2,h3");
    if (h) { h.id = h.id || "sheet-title"; el.setAttribute("aria-labelledby", h.id); } else el.removeAttribute("aria-labelledby");
    const t = setTimeout(() => { if (!el.contains(document.activeElement)) el.focus(); }, 60);
    return () => clearTimeout(t);
  }, [sh && sh.n]);
  if (!sh) return null;
  return <div className="scrim" id="scrim" onClick={e => { if (e.target === e.currentTarget) closeSheet(); }}>
    <div ref={ref} className={"sheet " + (sh.night ? "night" : "") + (sh.cls ? " " + sh.cls : "")} role="dialog" aria-modal="true" tabIndex={-1}><div className="grab"></div>{typeof sh.node === "function" ? sh.node() : sh.node}</div>
  </div>;
}
// keep keyboard focus inside an open sheet
function trapTab(e) {
  if (e.key !== "Tab") return;
  const sh = document.querySelector("#scrim .sheet"); if (!sh) return;
  const items = [...sh.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === sh)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

export default function TribeApp() {
  useSyncExternalStore(subscribe, getVersion, () => 0);
  useEffect(() => {
    const start = () => boot();
    // the Supabase library, the settings and the language switch load as separate scripts
    if (window.supabase && window.HEYTRIBE) start();
    else if (document.readyState === "complete") start();
    else addEventListener("load", start, { once: true });
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("change", onChange);
    document.addEventListener("keydown", onKey);
    document.addEventListener("keydown", trapTab);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("submit", onSubmit); document.removeEventListener("change", onChange); document.removeEventListener("keydown", onKey); document.removeEventListener("keydown", trapTab); };
  }, []);
  const ready = S.status === "ready" && S.members.length > 0;
  useLayoutEffect(() => {
    document.body.classList.toggle("kidmode", !!ready && UI.view === "kid");
    document.body.classList.toggle("has-side", !!ready && UI.view !== "kid");
    const on = document.querySelector(".gtab.on"); if (on) { const bar = on.parentElement; bar.scrollLeft = Math.max(0, on.offsetLeft - bar.offsetLeft - 24); }
  });
  let page;
  if (S.status === "loading") page = <Loading />;
  else if (S.status === "offline") page = <Offline />;
  else if (S.status === "auth") page = <AuthScreen />;
  else if (S.status === "welcome") page = <Welcome />;
  else if (S.status === "pending") page = <PendingScreen />;
  else if (!S.members.length) page = <Setup />;
  else {
    const view = (VIEWFN[UI.view] || Today)();
    page = <DeskPage>
      {G.TRIBE === "SAMPLE" ? <div className="samplebar"><span>Sample family. Changes stay on this device.</span><button data-act="sample-exit">{G.SESSION ? "Back to my tribe" : "Make my own"}</button></div> : null}
      {G.OFFLINE && G.TRIBE !== "SAMPLE" ? <div className="samplebar offbar"><span>You're offline. Showing what was saved on this device; changes need a connection.</span></div> : null}
      {groupOf(UI.view) ? <GroupBar /> : null}
      {view}
    </DeskPage>;
  }
  return <QueryClientProvider client={queryClient}>
    <aside className="side" id="side" hidden={!ready || UI.view === "kid"} aria-label="HeyTribe">{ready && UI.view !== "kid" ? <Side /> : null}</aside>
    <main id="app" aria-live="polite" data-view={ready ? UI.view : S.status}>{page}</main>
    <nav className="bar" aria-label="Main" hidden={!ready}><div className="in" id="nav">{ready ? <Nav /> : null}</div></nav>
    <div id="toast" className="toast" role="status" aria-live="polite" hidden={!G.toast}>{G.toast ? G.toast.text : ""}</div>
    <Sheet />
  </QueryClientProvider>;
}
