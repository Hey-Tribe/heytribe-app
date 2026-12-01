// Desktop layout: spread sections across the full width in balanced columns (shortest column first,
// reading order kept), and put side-by-side cards in a grid.
import { Children, Fragment, cloneElement, isValidElement, useLayoutEffect, useRef, useState } from "react";
import { S, UI } from "./core.js";
import { SecHead } from "./ui.jsx";

export const PAGE_COLS = ["home","health","docs","school","contacts","family","baby","routines","menu","sitter","trip","trips"];
export const isDesk = () => typeof window !== "undefined" && S.status === "ready" && S.members.length > 0 && UI.view !== "kid" && innerWidth >= 1024;
// the page area's inner width on desktop: the window less the side bar and the page padding
export const deskWidth = () => { const app = document.getElementById("app"); if (!app) return innerWidth; const cs = getComputedStyle(app); return app.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); };

// Flatten fragments and arrays so the page's top-level blocks can be looked at one by one.
export function flat(children, pre = "b") {
  const out = [];
  Children.forEach(children, (c, i) => {
    if (c == null || c === false || c === "") return;
    if (isValidElement(c) && c.type === Fragment) out.push(...flat(c.props.children, pre + i + "."));
    else out.push(isValidElement(c) ? cloneElement(c, { key: pre + i + (c.key != null ? ":" + c.key : "") }) : c);
  });
  return out;
}
const cls = el => isValidElement(el) && typeof el.props.className === "string" ? " " + el.props.className + " " : "";
const isPaper = el => cls(el).includes(" paper ") && !cls(el).includes(" cardgrid ");
const isHead = el => isValidElement(el) && (el.type === SecHead || cls(el).includes(" sechead "));

/* Masonry: n columns; each group goes to the shortest column so far, measured after the first paint. */
export function Masonry({ groups, n, groupClass }) {
  const host = useRef(null);
  const [place, setPlace] = useState(() => groups.map((_, i) => i % n));
  useLayoutEffect(() => {
    const el = host.current; if (!el) return;
    const hs = {}; el.querySelectorAll("[data-mg]").forEach(g => { hs[g.dataset.mg] = g.offsetHeight; });
    const cols = Array(n).fill(0), next = groups.map((_, i) => { let best = 0; for (let c = 0; c < n; c++) if (cols[c] < cols[best] - 1) best = c; cols[best] += (hs[i] || 0) + 1; return best; });
    if (next.join() !== place.join()) setPlace(next);
  });
  const fixed = place.length === groups.length ? place : groups.map((_, i) => i % n);
  return <div className="mcols" ref={host} style={{ "--n": n }}>
    {Array.from({ length: n }, (_, c) => <div className="mcol" key={c}>{groups.map((g, i) => fixed[i] === c ? <div className={groupClass} data-mg={i} key={i}>{g}</div> : null)}</div>)}
  </div>;
}

/* A page in one of the PAGE_COLS views: on desktop, runs of cards sit side by side and sections spread over columns. */
export function DeskPage({ children }) {
  const kids = flat(children);
  if (!isDesk() || !PAGE_COLS.includes(UI.view)) return <>{kids}</>;
  // side-by-side cards: any run of 2+ full-width cards at the top level becomes a grid
  const blocks = []; let run = [];
  const flush = () => { if (run.length > 1) blocks.push(<div className="cardgrid" key={"g" + blocks.length}>{run}</div>); else blocks.push(...run); run = []; };
  kids.forEach(k => { if (isPaper(k)) run.push(k); else { flush(); blocks.push(k); } }); flush();
  const w = deskWidth(), n = Math.max(1, Math.min(3, Math.floor((w + 28) / 520)));
  const first = blocks.findIndex(isHead);
  if (n < 2 || first < 0) return <>{blocks}</>;
  const groups = []; let g = null;
  blocks.slice(first).forEach(k => { if (isHead(k) || !g) { g = []; groups.push(g); } g.push(k); });
  if (groups.length < 2) return <>{blocks}</>;
  return <>{blocks.slice(0, first)}<Masonry key={UI.view + n + groups.length} groups={groups} n={n} groupClass="mgrp" /></>;
}
