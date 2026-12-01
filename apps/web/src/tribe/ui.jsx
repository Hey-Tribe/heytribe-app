// Shared pieces of markup: icons, the HeyTribe mark, faces, page and section headers.
import { S, UI, mem, sorted, okHex, okColor, SKINS, HAIRS, groupOf } from "./core.js";
import { I } from "./icons.js";

export const Ico = ({ n, s = 22, sw = 1.8 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: I[n] || "" }} />
);
export const Mark = ({ w, body = "var(--sage)", heart = "var(--sage-ink, #173029)" }) => (
  <svg width={w} height={Math.round(w * 78 / 76)} viewBox="12 10 76 78" aria-hidden="true">
    <rect x="14" y="20" width="72" height="66" rx="14" fill="none" style={{ stroke: body }} strokeWidth="6" />
    <path d="M14 34 A14 14 0 0 1 28 20 H72 A14 14 0 0 1 86 34 V40 H14 Z" style={{ fill: body }} />
    <path d="M34 12 V26 M66 12 V26" fill="none" style={{ stroke: body }} strokeWidth="6" strokeLinecap="round" />
    <path transform="translate(50 60) scale(0.95)" d="M0 16 C-14 7 -18 0 -15 -6 C-12 -12 -4 -11 0 -5 C4 -11 12 -12 15 -6 C18 0 14 7 0 16 Z" style={{ fill: heart }} />
  </svg>
);
export const Scrib = () => (
  <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M1 6 C 15 2, 25 9, 40 5 S 70 2, 99 5" fill="none" stroke="var(--sage)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinecap="round" /></svg>
);
export const Squiggle = ({ w }) => (
  <svg width={w} height="12" viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8 C 22 2, 38 11, 60 6 S 98 2, 118 7" fill="none" stroke="var(--sage)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
);
export const Tick = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;
export const TickB = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;
export const StrikeIf = ({ on, t }) => on ? <span className="strike">{t}<Scrib /></span> : <>{t}</>;

export function Face({ m, size = 36 }) {
  if (!m) return <span className="face" style={{ width: size, height: size, background: "var(--line)" }}></span>;
  const s = ["short", "long", "kid", "baby"].includes(m.style) ? m.style : "short";
  const small = s === "kid" || s === "baby", hr = small ? 9.5 : 10, hy = small ? 22 : 21;
  const skin = okHex(m.skin, SKINS[1]), hair = okHex(m.hair, HAIRS[1]), c = okColor(m.color);
  const hp = {
    short: <path d="M9.8 20.5 Q9.6 9.5 20 9.6 Q30.4 9.5 30.2 20.5 Q28.5 14.2 21 14.6 Q15 13.8 12.5 17 Q11 18.4 9.8 20.5Z" fill={hair} />,
    long: <><circle cx="20" cy="8.6" r="4.6" fill={hair} /><path d="M9.6 25 Q8.6 10.6 20 10.8 Q31.4 10.6 30.4 25 Q29.4 15.8 20 15.2 Q12.6 15.4 9.6 25Z" fill={hair} /></>,
    kid: <path d="M10.6 20.5 Q10.2 12 20 11.8 Q29.8 12 29.4 20.5 L27 16.2 L24.4 18 L22 14.8 L19 17.6 L16.2 15 L13.6 17.8Z" fill={hair} />,
    baby: <path d="M19 13.2 q1.4 -4.4 4.6 -2.6 q-2.6 0.2 -2.4 3" fill="none" stroke={hair} strokeWidth="1.6" strokeLinecap="round" />
  }[s];
  return (
    <span className="face" style={{ width: size, height: size }} title={m.name}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="20" style={{ fill: `var(--m-${c}-bg)` }} />
        <path d="M7 41 Q8 31 20 31 Q32 31 33 41Z" style={{ fill: `var(--m-${c})` }} />
        <circle cx="20" cy={hy} r={hr} fill={skin} />{hp}
        <circle cx="14.6" cy={hy + 3.6} r="1.6" fill="#E59A8A" opacity=".45" /><circle cx="25.4" cy={hy + 3.6} r="1.6" fill="#E59A8A" opacity=".45" />
        <circle cx="16.6" cy={hy + .6} r="1.15" fill="#2F3B45" /><circle cx="23.4" cy={hy + .6} r="1.15" fill="#2F3B45" />
        <path d={`M17.6 ${hy + 4.2} Q20 ${hy + 6.2} 22.4 ${hy + 4.2}`} fill="none" stroke="#2F3B45" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    </span>
  );
}
export const Everyone = ({ size = 24 }) => <span className="faces">{sorted(S.members).slice(0, 4).map(m => <Face key={m.id} m={m} size={size} />)}</span>;
export const WhoFace = ({ id, size }) => id === "all" ? <Everyone size={Math.round(size * 0.7)} /> : <Face m={mem(id)} size={size} />;

export function PageHead({ title, actions = null, back = "today", sub = "" }) {
  const backLabel = back === "today" ? "Today" : back === "trips" ? "Trips" : "Back";
  const inSection = back === "today" && !!groupOf(UI.view);
  return (
    <div className="between" style={{ alignItems: "flex-start" }}>
      <div className="col" style={{ gap: 6, minWidth: 0 }}>
        {inSection ? null : <button className="small row" data-go={back} style={{ gap: 4, fontWeight: 600 }}><Ico n="back" s={14} sw={2.4} />{backLabel}</button>}
        <h1 className="title">{title}</h1>
        {sub ? <span className="small" style={{ fontSize: 14 }}>{sub}</span> : null}
      </div>
      <div className="row" style={{ gap: 8, flexShrink: 0, marginTop: inSection ? 4 : 24 }}>{actions}</div>
    </div>
  );
}
export const AddBtn = ({ label, ...attrs }) => <button className="iconbtn solid" {...attrs} aria-label={label}><Ico n="plus" s={20} sw={2.2} /></button>;
export const SecHead = ({ label, attrs, action }) => (
  <div className="sechead"><span className="eyebrow">{label}</span>{attrs ? <button {...attrs}>+ {action}</button> : null}</div>
);
export const PersonChips = ({ sel, act, list }) => (
  <div className="chips" style={{ marginTop: 14 }}>{(list || sorted(S.members)).map(p => <button key={p.id} className={"chip " + (p.id === sel ? "on" : "")} data-act={act} data-id={p.id}><Face m={p} size={28} />{p.name}</button>)}</div>
);
export const MemberOptions = ({ extra = null }) => <>{extra}{sorted(S.members).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</>;
