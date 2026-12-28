"use client";
import { useEffect, useRef, useState } from "react";
import { STATUS_LABEL } from "./lib.js";

const ICON = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.3 0 4 1.5 4.6 4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>',
  map: '<path d="M9 4l6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>',
  inbox: '<path d="M4 13l2-8h12l2 8v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  pulse: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  megaphone: '<path d="M3 11v2a2 2 0 0 0 2 2h1l4 4V5L6 9H5a2 2 0 0 0-2 2z"/><path d="M16 8a5 5 0 0 1 0 8"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3-3"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>'
};

export const Ico = ({ n, s = 18 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON[n] || "" }} />
);

export const Badge = ({ s, children }) => <span className={"badge b-" + (s || "none")}>{children || STATUS_LABEL[s] || s || "Unknown"}</span>;

export const Kpi = ({ l, v, d }) => (
  <div className="card kpi"><div className="l">{l}</div><div className="v tab">{v}</div><div className="d">{d}</div></div>
);

export const Loading = () => (
  <div className="skel" aria-busy="true" aria-live="polite">
    <div className="skel-row" /><div className="skel-row" /><div className="skel-row" />
  </div>
);

export const Failed = ({ err, retry }) => (
  <div className="card">
    <h2>Could not load this page</h2>
    <p className="sub">{err?.message || "Something went wrong."}</p>
    {retry ? <button className="btn ghost sm" onClick={retry}>Retry</button> : null}
  </div>
);

export function Screen({ st, children, retry }) {
  if (st.err) return <Failed err={st.err} retry={retry} />;
  if (!st.d) return <Loading />;
  return children(st.d);
}

export const Empty = ({ children }) => <div className="card empty">{children}</div>;

export const Waiting = ({ what, who, children }) => (
  <div className="banner wait">
    <div>
      <b>Waiting on: {what}{who ? " (" + who + ")" : ""}</b>
      {children ? <div className="sub" style={{ marginTop: 4 }}>{children}</div> : null}
    </div>
  </div>
);

export function PageHead({ title, purpose, action }) {
  return (
    <div className="head">
      <div>
        <h1>{title}</h1>
        {purpose ? <p className="sub">{purpose}</p> : null}
      </div>
      {action || null}
    </div>
  );
}

export function Scrim({ center, close, children, label }) {
  const box = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    const node = box.current;
    const focusable = () => [...(node?.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])") || [])];
    focusable()[0]?.focus();
    const onKey = e => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab") {
        const list = focusable();
        if (!list.length) return;
        const first = list[0], last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [close]);
  return (
    <div className={"scrim" + (center ? " center" : "")} onClick={e => { if (e.target === e.currentTarget || e.target.closest("[data-x]")) close(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={label || "Details"} className={center ? "modal-wrap" : "drawer-wrap"}>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ title, body, confirmLabel, danger, requireText, reason, onCancel, onConfirm }) {
  const typed = useRef(null);
  const why = useRef(null);
  return (
    <Scrim center close={onCancel} label={title}>
      <form className="modal" onSubmit={e => {
        e.preventDefault();
        if (requireText && typed.current.value.trim() !== requireText) return;
        if (reason && !why.current.value.trim()) return;
        onConfirm({ typed: typed.current?.value.trim() || "", reason: why.current?.value.trim() || "" });
      }}>
        <h1>{title}</h1>
        <p className="sub" style={{ margin: 0 }}>{body}</p>
        {reason ? <div className="field"><label htmlFor="cf-r">Reason</label><input id="cf-r" ref={why} required /></div> : null}
        {requireText ? <div className="field"><label htmlFor="cf-t">Type {requireText} to confirm</label><input id="cf-t" ref={typed} required autoComplete="off" /></div> : null}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn ghost" data-x="" onClick={onCancel}>Cancel</button>
          <button className={"btn" + (danger ? " danger" : "")}>{confirmLabel || "Confirm"}</button>
        </div>
      </form>
    </Scrim>
  );
}

function chartLabel(r) {
  return new Date((r.day || r.date) + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function chartLabelWidth(text) {
  if (typeof document === "undefined") return text.length * 7;
  const ctx = chartLabelWidth.ctx || (chartLabelWidth.ctx = document.createElement("canvas").getContext("2d"));
  ctx.font = '12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
  return ctx.measureText(text).width;
}

export function BarChart({ rows, o, id }) {
  const wrap = useRef(null);
  const [W, setW] = useState(640);
  const hasRows = rows.length > 0;
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => setW(Math.max(280, Math.round(el.clientWidth) || 640));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasRows]);
  const K = o.key, H = 220, P = { l: 46, r: 12, t: 12, b: 36 };
  const n = rows.length || 1;
  const max = Math.max(4, ...rows.map(r => Number(r[K]) || 0));
  const step = Math.ceil(max / 4), top = step * 4, bw = (W - P.l - P.r) / n, gap = Math.max(2, Math.min(8, bw * 0.18));
  const y = v => P.t + (H - P.t - P.b) * (1 - v / top);
  if (!hasRows) return <div className="empty">No data yet</div>;
  const g = [];
  for (let i = 0; i <= 4; i++) {
    const v = step * i, yy = y(v);
    g.push(<line key={"g" + i} x1={P.l} x2={W - P.r} y1={yy} y2={yy} stroke="#E1E6E1" strokeWidth="1" />);
    g.push(<text key={"gt" + i} x={P.l - 8} y={yy + 4} fontSize="12" fill="#555E67" textAnchor="end">{v}</text>);
  }
  const last = n - 1;
  const lastText = chartLabel(rows[last]);
  const lastRight = W - 2;
  const lastLeft = lastRight - chartLabelWidth(lastText);
  const labelEvery = Math.max(1, Math.round(n / (W < 480 ? 4 : 6)));
  rows.forEach((r, i) => {
    const v = Number(r[K]) || 0, x = P.l + i * bw + gap / 2, w = Math.max(1, bw - gap), h = Math.max(0, y(0) - y(v));
    if (h > 0) {
      const rr = Math.min(4, w / 2, h);
      g.push(<path key={"b" + i} d={`M${x},${y(0)} V${y(v) + rr} Q${x},${y(v)} ${x + rr},${y(v)} H${x + w - rr} Q${x + w},${y(v)} ${x + w},${y(v) + rr} V${y(0)} Z`} fill="#5E8C7A" />);
    }
    const text = chartLabel(r);
    if (i === last) {
      g.push(<text key={"x" + i} x={lastRight} y={H - 14} fontSize="12" fill="#555E67" textAnchor="end">{text}</text>);
      return;
    }
    if (i % labelEvery !== 0) return;
    const cx = x + w / 2;
    const half = chartLabelWidth(text) / 2;
    const left = i === 0 ? Math.max(2, cx - half) : cx - half;
    const right = i === 0 ? left + chartLabelWidth(text) : cx + half;
    if (right + 8 > lastLeft) return;
    if (i === 0) g.push(<text key={"x" + i} x={left} y={H - 14} fontSize="12" fill="#555E67" textAnchor="start">{text}</text>);
    else g.push(<text key={"x" + i} x={cx} y={H - 14} fontSize="12" fill="#555E67" textAnchor="middle">{text}</text>);
  });
  return (
    <div className="chart" id={id} ref={wrap}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={o.aria}>{g}<line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke="#C9D3CC" /></svg>
    </div>
  );
}
