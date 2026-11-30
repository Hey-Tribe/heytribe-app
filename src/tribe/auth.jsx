// Screens before the family is open: loading, offline, sign in, waiting for approval, welcome and first setup.
import { S, G, UI, render, store, knownTribes, lang } from "./core.js";
import { Ico, Mark } from "./ui.jsx";
import { InstallCard } from "./cards.jsx";

export const Loading = () => <div className="col" style={{ gap: 18, paddingTop: 40, alignItems: "center", textAlign: "center" }}><Mark w={56} /><div className="serif" style={{ fontSize: 26 }}>Gathering your tribe…</div><div className="small">Syncing plans, chores and lists.</div></div>;
export const Offline = () => <div className="col" style={{ gap: 16, paddingTop: 40 }}><Mark w={44} /><h1 className="title">Can't reach HeyTribe</h1><p className="small" style={{ fontSize: 15, lineHeight: 1.5 }}>Check your connection and try again. Anything you already see is safe.</p><button className="btn primary" onClick={() => location.reload()}>Try again</button></div>;

/* Sign in with Apple or Google. The buttons appear on their own once a provider is switched on in Supabase. */
export const OAUTH = { google: false, apple: false };
export async function loadProviders() {
  const CFG = window.HEYTRIBE || {};
  try {
    const r = await fetch(CFG.supabaseUrl + "/auth/v1/settings", { headers: { apikey: CFG.supabaseKey || CFG.supabaseAnonKey } });
    const j = r.ok ? await r.json() : {};
    OAUTH.google = !!(j.external && j.external.google); OAUTH.apple = !!(j.external && j.external.apple);
  } catch (e) { }
  if (S.status === "auth" && (OAUTH.google || OAUTH.apple)) render();
}
const AppleSvg = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-2.99-.79-1.54.02-2.96.9-3.75 2.27-1.6 2.78-.41 6.89 1.15 9.14.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.78.74 2.99.72 1.24-.02 2.02-1.12 2.77-2.23.88-1.28 1.24-2.52 1.26-2.59-.03-.01-2.41-.93-2.43-3.65ZM14.09 5.84c.63-.77 1.06-1.83.94-2.89-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.79 1.02.08 2.06-.52 2.69-1.27Z" /></svg>;
const GoogleSvg = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81Z" /><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24Z" /><path fill="#FBBC05" d="M5.28 14.28a7.2 7.2 0 0 1 0-4.56V6.61H1.27a12 12 0 0 0 0 10.78l4.01-3.11Z" /><path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.27 6.61l4.01 3.11C6.22 6.88 8.87 4.77 12 4.77Z" /></svg>;
function SocialButtons() {
  if (!OAUTH.apple && !OAUTH.google) return null;
  const B = ({ p, label, Svg, cls }) => <button type="button" className={"btn oauth " + cls} data-act="oauth" data-p={p} disabled={!!G.busy["oauth-" + p]}><Svg /><span>{G.busy["oauth-" + p] || label}</span></button>;
  return <div className="col" style={{ gap: 10 }}>{OAUTH.apple ? <B p="apple" label="Continue with Apple" Svg={AppleSvg} cls="oauth-apple" /> : null}{OAUTH.google ? <B p="google" label="Continue with Google" Svg={GoogleSvg} cls="oauth-google" /> : null}
    <div className="oauth-or small"><span>or use your email</span></div></div>;
}
export async function oauthGo(p) {
  if (p !== "apple" && p !== "google") return;
  UI.authErr = "";
  store.set("ht-onboard", UI.onboard || "");
  G.busy["oauth-" + p] = "Opening…"; render();
  try {
    const o = await G.sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: location.origin + "/app/", queryParams: p === "google" ? { prompt: "select_account" } : undefined } });
    if (o.error) throw o.error;
    return; // the browser is leaving for Apple or Google
  } catch (e) {
    const m = String(e && (e.code || e.message) || "");
    if (!/cancel/i.test(m)) UI.authErr = `Couldn't sign in with ${p === "apple" ? "Apple" : "Google"}. Try again, or use your email.`;
  } finally { delete G.busy["oauth-" + p]; render(); }
}
export function firstNameGuess() {
  const md = (G.SESSION && G.SESSION.user && G.SESSION.user.user_metadata) || {};
  const n = md.given_name || md.first_name || String(md.full_name || md.name || "").split(" ")[0] || "";
  return n.slice(0, 20);
}
const AgreeLine = () => <p className="small" style={{ margin: 0, lineHeight: 1.45 }}>By continuing, you agree to the <a href="/terms.html" target="_blank" rel="noopener">Terms</a> and the <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>;
export const HelpLine = () => <p className="small help-line" style={{ margin: 0 }}>Need help? <a href="/help.html" target="_blank" rel="noopener">Help center</a> · <a href="/contact.html" target="_blank" rel="noopener">Contact us</a></p>;
const Logo = ({ w = 26, fs = 19 }) => <div className="row" style={{ gap: 8 }}><Mark w={w} /><span className="ht-word" style={{ fontSize: fs }}>Hey Tribe</span></div>;
const SampleChoice = ({ sub }) => <button className="choice" data-act="try-sample"><span className="lic" style={{ background: "var(--m-rose-bg)", color: "var(--m-rose)" }}><Ico n="smile" s={24} /></span><span className="col grow"><b style={{ fontWeight: 600, fontSize: 16 }}>Look around with a sample family</b><span className="small">{sub}</span></span><Ico n="fwd" s={18} sw={2} /></button>;

export function AuthScreen() {
  const m = UI.auth || "signin";
  const Email = ({ v = "" }) => <div className="field"><label htmlFor="au-email">Email</label><input id="au-email" name="email" type={m === "signin" ? "text" : "email"} inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck="false" autoComplete="username" required defaultValue={v} autoFocus={m !== "reset" && matchMedia("(pointer:fine)").matches} /></div>;
  const Pw = ({ id, label, ac }) => <div className="field"><label htmlFor={id}>{label}</label><input id={id} name={id === "au-pw2" ? "password2" : "password"} type="password" minLength={8} autoComplete={ac} required /></div>;
  const err = <p className="form-err small" id="au-err" role="alert">{UI.authErr || ""}</p>;
  const Link = ({ mode, t }) => <button type="button" className="small" data-act="auth-mode" data-mode={mode} style={{ fontWeight: 600, color: "var(--sage-ink)" }}>{t}</button>;
  const go = label => <button className="btn primary" id="au-go" disabled={!!G.busy["au-go"]}>{G.busy["au-go"] || label}</button>;
  let body;
  if (m === "signup") body = <form data-form="auth-signup" className="col" style={{ gap: 14 }} key="signup"><h1 className="title" style={{ fontSize: 38 }}>Make your account</h1>
    <p className="small" style={{ fontSize: 15, margin: 0 }}>One login per person. Then start your tribe or join your family's with their code.</p>
    <SocialButtons /><Email v={UI.authEmail} /><Pw id="au-pw" label="Password (8 or more characters)" ac="new-password" />
    {go("Create account")}{err}<AgreeLine />
    <p className="small" style={{ margin: 0 }}>Already have one? <Link mode="signin" t="Log in" /></p></form>;
  else if (m === "forgot") body = <form data-form="auth-forgot" className="col" style={{ gap: 14 }} key="forgot"><h1 className="title" style={{ fontSize: 38 }}>Reset your password</h1>
    <p className="small" style={{ fontSize: 15, margin: 0 }}>We'll email you a link to choose a new one.</p>
    <Email v={UI.authEmail} />{go("Send the link")}{err}
    <p className="small" style={{ margin: 0 }}><Link mode="signin" t="Back to log in" /></p></form>;
  else if (m === "reset") body = <form data-form="auth-reset" className="col" style={{ gap: 14 }} key="reset"><h1 className="title" style={{ fontSize: 38 }}>Choose a new password</h1>
    <Pw id="au-pw" label="New password (8 or more characters)" ac="new-password" />{go("Save password")}{err}</form>;
  else if (m === "check") body = <div className="col" style={{ gap: 14 }}><h1 className="title" style={{ fontSize: 38 }}>Check your email</h1>
    <p style={{ fontSize: 16, lineHeight: 1.5, margin: 0, color: "var(--muted)" }}>{UI.authMsg || "We sent you a link. Open it on this device to finish."}</p>
    <p className="small" style={{ margin: 0 }}><Link mode="signin" t="Back to log in" /></p></div>;
  else body = <form data-form="auth-signin" className="col" style={{ gap: 14 }} key="signin"><h1 className="title" style={{ fontSize: 44 }}>Log in</h1>
    <SocialButtons /><Email v={UI.authEmail} /><Pw id="au-pw" label="Password" ac="current-password" />
    {go("Log in")}{err}<AgreeLine />
    <div className="between" style={{ flexWrap: "wrap", gap: 8 }}><Link mode="forgot" t="Forgot password?" /><span className="small">New here? <Link mode="signup" t="Make an account" /></span></div></form>;
  const es = lang() === "es";
  return <div className="col" style={{ gap: 22, paddingTop: 18 }}><div className="between"><Logo /><button className="small lang-sw" data-act="lang" data-l={es ? "en" : "es"} data-no-tr="">{es ? "English" : "Español"}</button></div>{body}
    {m === "signin" || m === "signup" ? <SampleChoice sub="No account needed" /> : null}{m === "signin" ? <InstallCard /> : null}<HelpLine /></div>;
}

const SignedIn = () => G.SESSION ? <p className="small" style={{ margin: 0 }}>Signed in as {G.SESSION.user.email || ""} · <button className="small" data-act="sign-out" style={{ fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>Log out</button></p> : null;

export function PendingScreen() {
  return <div className="col" style={{ gap: 18, paddingTop: 30 }}><Mark w={48} />
    <h1 className="title">Waiting for approval</h1>
    <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.55 }}>You asked to join the family with code <b className="sel" data-no-tr="">{G.PENDING[0] || ""}</b>. A parent in that family needs to approve you. Ask them to open HeyTribe and check Family &amp; settings.</p>
    <div className="row" style={{ gap: 10, flexWrap: "wrap" }}><button className="btn primary" data-act="pending-check">Check again</button><button className="btn ghost" data-act="pending-cancel">Cancel request</button></div>
    <button className="small" data-act="onboard" data-mode="" style={{ textAlign: "left", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>Start or join a different family</button>
    <SignedIn /><HelpLine /></div>;
}

export function Welcome() {
  const o = UI.onboard, known = knownTribes();
  const Choice = ({ mode, ic, tone, t, s }) => <button className="choice" data-act="onboard" data-mode={mode}><span className="lic" style={{ background: `var(--m-${tone}-bg)`, color: `var(--m-${tone})` }}><Ico n={ic} s={24} /></span><span className="col grow"><b style={{ fontWeight: 600, fontSize: 16 }}>{t}</b><span className="small">{s}</span></span><Ico n="fwd" s={18} sw={2} /></button>;
  const btn = (id, label) => <button className="btn primary" id={id} disabled={!!G.busy[id]}>{G.busy[id] || label}</button>;
  let body;
  if (o === "create") body = <form data-form="create-tribe" className="col" style={{ gap: 14 }} key="create">
    <h2 className="serif" style={{ fontSize: 30, margin: 0 }}>Start your tribe</h2>
    <div className="field"><label htmlFor="tb-name">Family name</label><input id="tb-name" name="tribe" maxLength={40} placeholder="The Rivera family" required autoFocus /></div>
    <div className="field"><label htmlFor="tb-you">Your first name</label><input id="tb-you" name="you" maxLength={20} placeholder="Alex" defaultValue={firstNameGuess()} required /></div>
    {btn("tb-go", "Create our tribe")}
    <p className="form-err small" id="tb-err" role="alert">{G.errs["tb-err"]}</p>
    <button type="button" className="small" data-act="onboard" data-mode="" style={{ fontWeight: 600 }}>Back</button></form>;
  else if (o === "join") body = <form data-form="join-tribe" className="col" style={{ gap: 14 }} key="join">
    <h2 className="serif" style={{ fontSize: 30, margin: 0 }}>Join your family</h2>
    <p className="small" style={{ fontSize: 14, margin: 0 }}>Ask someone in your tribe for the 6-character code. They'll find it under Family &amp; settings.</p>
    <div className="field"><label htmlFor="jn-code">Invite code</label><input id="jn-code" name="code" maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck="false" placeholder="K7Q2PX" required autoFocus style={{ textTransform: "uppercase", letterSpacing: 4, fontSize: 22 }} /></div>
    {btn("jn-go", "Join")}
    <p className="form-err small" id="jn-err" role="alert">{G.errs["jn-err"]}</p>
    <button type="button" className="small" data-act="onboard" data-mode="" style={{ fontWeight: 600 }}>Back</button></form>;
  else body = <div className="col" style={{ gap: 10 }}>
    <Choice mode="create" ic="plus" tone="sage" t="Start a new tribe" s="Set up your family in two minutes" />
    <Choice mode="join" ic="users" tone="blue" t="Join with an invite code" s="Someone in your family already started one" />
    <SampleChoice sub="A shared demo anyone can try" /></div>;
  return <div className="col" style={{ gap: 22, paddingTop: 18 }}><Logo />
    {!o ? <><h1 className="title" style={{ fontSize: 34 }}>Your family's calendar, chores and lists in one place.</h1>
      <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.5, margin: 0 }}>Plans, chores, lists, meds, bills and the baby's naps, shared live with everyone in your house.</p></> : null}
    {body}
    {!o && known.length ? <div className="col" style={{ gap: 8 }}><span className="eyebrow">Your tribes</span>{known.map(t => <button key={t.code} className="choice" data-act="switch-tribe" data-code={t.code}><span className="lic" style={{ background: "var(--sage-soft)", color: "var(--sage-ink)" }}><Ico n="home" s={22} /></span><span className="col grow"><b style={{ fontWeight: 600 }}>{t.name}</b><span className="small">Code {t.code}</span></span><Ico n="fwd" s={18} sw={2} /></button>)}</div> : null}
    <SignedIn />
    {G.TRIBE && S.members.length ? <button className="small" data-act="back-tribe" style={{ fontWeight: 600, textAlign: "left" }}>Back to {S.tribe?.name || "your tribe"}</button> : null}
    <HelpLine />
  </div>;
}

export function Setup() {
  return <div className="col" style={{ gap: 18, paddingTop: 24 }}>
    <Logo w={24} fs={18} />
    <h1 className="title">{S.tribe?.name || "Your tribe"} is ready</h1>
    <div className="empty"><span className="hand">nobody here yet</span>Add yourself first, then your partner and kids.</div>
    <button className="btn dark" data-act="member-new">Add a family member</button>
    <button className="small" data-act="onboard" data-mode="" style={{ fontWeight: 600 }}>Switch tribe</button></div>;
}
