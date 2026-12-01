// Starting up: sign-in state, which family to open, live updates from the server, and the Terms check.
import { S, G, UI, EMPTY, P, render, store, toast, openSheet, closeSheet, clearHash, rememberTribe, makeDb, applyTheme, initView,
  TERMS_VERSION, PRIVACY_VERSION, VIEWS, go } from "./core.js";
import { loadPlan, loadBilling, loadTickets, loadLogins, loadReminders, loadAnnouncements, loadMemberships, remInit, SUP } from "./services.js";
import { loadProviders } from "./auth.jsx";
import { initAnalytics, trackAuth } from "../lib/analytics.js";
import { whoSheet } from "./sheets.jsx";

const COLS = ["members","events","chores","items","meals","notes","baby","routines","meds","health","contacts","school","home","docs","trips","countdowns"];
function apply(c, docs){
  switch(c){
    case "members": S.members = docs.filter(m=>m.name); break;
    case "events": S.events = docs.filter(e=>e.title && e.date).map(e=>({...e, start:+e.start||0, end:+e.end||(+e.start||0)+60})); break;
    case "meals": S.meals = Object.fromEntries(docs.map(m=>[m.id,m])); break;
    case "baby": S.baby = Object.fromEntries(docs.map(b=>[b.id,b])); break;
    case "chores": case "routines": S[c] = docs.filter(x=>x.title||x.name); break;
    case "items": case "notes": S[c] = docs.filter(x=>x.text); break;
    default: S[c] = docs;
  }
}
export function unsubAll(){ G.unsubs.forEach(u=>{ try{ u(); }catch(e){} }); G.unsubs = []; }
export function connect(code){
  unsubAll();
  G.TRIBE = code; store.set("ht-tribe", code); rememberTribe(code); G.PLAN = null; G.LOGINS = []; G.OFFLINE = false; loadPlan(code); loadTickets(); loadLogins(code); loadReminders(); loadAnnouncements();
  Object.assign(S, EMPTY()); S.status = "loading"; UI.who = null; UI.choreMember = null; render();
  const db = G.db, got = new Set(), need = COLS.length + 3;
  const done = k => {
    got.add(k);
    if(got.size >= need && S.status === "loading"){ S.status = "ready"; if(UI.askWho && S.members.length){ UI.askWho = false; setTimeout(whoSheet, 60); } }
    if(S.status !== "welcome") render();
  };
  COLS.forEach(c => G.unsubs.push(db.collection(P(c)).onSnapshot(s => { apply(c, s.docs.map(d=>({id:d.id, ...d.data()}))); done(c); }, () => done(c))));
  G.unsubs.push(db.doc(P("poll/current")).onSnapshot(s => { const d = s.exists ? s.data() : null; S.poll = d && Array.isArray(d.options) && d.options.length ? d : null; done("poll"); }, () => done("poll")));
  G.unsubs.push(db.doc(P("info/sitter")).onSnapshot(s => { S.sitter = s.exists ? s.data() : {}; done("sitter"); }, () => done("sitter")));
  G.unsubs.push(db.doc(P("info/custody")).onSnapshot(s => { S.custody = s.exists ? s.data() : null; if(S.status === "ready") render(); }, () => {}));
  G.unsubs.push(db.doc(P("info/usage")).onSnapshot(s => { S.usage = s.exists ? s.data() : {}; }, () => {}));
  G.unsubs.push(db.doc("tribes/"+code).onSnapshot(s => { S.tribe = s.exists ? {id:code, ...s.data()} : {id:code, name:"Your tribe"}; rememberTribe(code, S.tribe.name); done("tribe"); }, () => done("tribe")));
  setTimeout(() => { if(S.status === "loading" && G.TRIBE === code){ S.status = "ready"; render(); } }, 6000);
}

/* Terms records: new accounts agreed on the sign-up screen; everyone else is asked once when the Terms or Privacy Policy change. */
let TERMS_ASKED = false;
export async function recordTerms(source){
  if(!G.SESSION) return;
  const r = await G.sb.from("terms_acceptances").insert({ terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, source });
  if(r.error && !/duplicate/i.test(r.error.message || "")) console.warn("terms", r.error.message);
}
async function checkTerms(){
  if(!G.SESSION || TERMS_ASKED) return;
  const now = await G.sb.from("terms_acceptances").select("terms_version").eq("terms_version", TERMS_VERSION).eq("privacy_version", PRIVACY_VERSION).limit(1);
  if(now.error || (now.data || []).length) return; // agreed already (or the table isn't there yet)
  TERMS_ASKED = true;
  const ever = await G.sb.from("terms_acceptances").select("terms_version").limit(1);
  const fresh = Date.now() - new Date(G.SESSION.user.created_at).getTime() < 864e5;
  if(!ever.error && !(ever.data || []).length && fresh){ await recordTerms("sign_up"); return; }
  if(G.sheet) return;
  openSheet(() => <div className="col" style={{ gap: 14 }}>
    <h2 className="serif" style={{ fontSize: 28, margin: 0 }}>We updated our Terms</h2>
    <p style={{ margin: 0, lineHeight: 1.5, color: "var(--muted)" }}>We changed the Terms and the Privacy Policy on November 6, 2026: plan prices, the free trial, and how phone app purchases work.</p>
    <div className="row" style={{ gap: 14, flexWrap: "wrap" }}><a href="/terms.html" target="_blank" rel="noopener" style={{ fontWeight: 600 }}>Read the Terms</a><a href="/privacy.html" target="_blank" rel="noopener" style={{ fontWeight: 600 }}>Read the Privacy Policy</a></div>
    <button className="btn primary" data-act="terms-agree">I agree</button>
    <p className="small" style={{ margin: 0, lineHeight: 1.45 }}>If you don't agree, you can delete your account in Family &amp; settings.</p>
  </div>);
}
export async function afterLogin(){
  setTimeout(() => { checkTerms().catch(() => {}); }, 1500);
  const h = (location.hash||"").slice(1);
  const del = await G.sb.rpc("my_deletion_pending");
  if(del && del.data === true){ await G.sb.auth.signOut(); UI.auth = "signin"; UI.authErr = "This account is being deleted. Write to hello@heytribe.app if that's a mistake."; S.status = "auth"; render(); return; }
  const list = await loadMemberships();
  if(list === null){ S.status = "offline"; render(); return; }
  if(!list.length && G.PENDING.length && h !== "create" && h !== "join"){ G.TRIBE = null; S.status = "pending"; render(); return; }
  if(h === "create" || h === "join"){ clearHash(); UI.onboard = h; S.status = "welcome"; render(); return; }
  const ob = store.get("ht-onboard"); if(ob !== null) store.del("ht-onboard");
  if(!list.length && (ob === "create" || ob === "join")){ G.TRIBE = null; UI.onboard = ob; S.status = "welcome"; render(); return; }
  if(h === "sample"){ clearHash(); connect("SAMPLE"); return; }
  const saved = store.get("ht-tribe");
  const pick = list.find(t => t.code === saved) || list[0];
  if(pick){ if(G.TRIBE !== pick.code || S.status !== "ready") connect(pick.code); }
  else { G.TRIBE = null; S.status = "welcome"; render(); }
}

let started = false;
export function boot(){
  if(started) return; started = true;
  initView(); applyTheme(); remInit();
  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme); } catch(e){}
  const CFG = window.HEYTRIBE || {}, KEY = CFG.supabaseKey || CFG.supabaseAnonKey;
  if(window.HTi18n) window.HTi18n.start('/app/i18n/es-app.json?v=2026110904', document.body);
  if("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/app/sw.js", { scope: "/app/" }).catch(() => {});
  addEventListener("online", () => { if(G.TRIBE && G.TRIBE !== "SAMPLE" && G.db){ G.db.refresh(); } });
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); G.INSTALL_EVT = e; if(G.SESSION) render(); });
  addEventListener("appinstalled", () => { G.INSTALL_EVT = null; toast("HeyTribe is on your home screen"); });
  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if(h === "create" || h === "join"){ UI.onboard = h; if(G.SESSION){ S.status = "welcome"; } else { UI.auth = "signup"; S.status = "auth"; } render(); }
    else if(h === "sample"){ if(G.db){ clearHash(); connect("SAMPLE"); } }
    else if(VIEWS.includes(h) && S.status === "ready") go(h);
  });
  setInterval(() => { if(!G.sheet && S.status==="ready" && ["today","calendar","baby","health","kid"].includes(UI.view)) render(); }, 60000);
  let deskT = 0; addEventListener("resize", () => { clearTimeout(deskT); deskT = setTimeout(() => { if(S.status === "ready" && innerWidth >= 1024 && !G.sheet) render(); }, 180); });
  initAnalytics();
  loadBilling();
  render();
  if(!window.supabase || !CFG.supabaseUrl || !KEY){ S.status = "offline"; render(); return; }
  const sb = G.sb = window.supabase.createClient(CFG.supabaseUrl, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" } });
  trackAuth(sb);
  G.db = makeDb(sb);
  const bq = /[?&]billing=(success|cancel)/.exec(location.search);
  if(bq){ try { history.replaceState(null, "", location.pathname + location.hash); } catch(e){} if(bq[1] === "success"){ setTimeout(() => toast("Welcome to Premium. Thanks for supporting HeyTribe!"), 1200); [3000, 8000, 15000].forEach(t => setTimeout(() => G.TRIBE && loadPlan(G.TRIBE), t)); } }
  loadProviders();
  { const q = new URLSearchParams(location.search), hq = new URLSearchParams((location.hash||"").slice(1));
    if(q.get("error_description") || hq.get("error_description")){ UI.auth = "signin"; UI.authErr = "That sign-in didn't finish. Try again, or use your email."; try { history.replaceState(null, "", location.pathname); } catch(e){} } }
  const h0 = (location.hash||"").slice(1);
  if(h0 === "login" || h0 === "signup"){ UI.auth = h0 === "login" ? "signin" : "signup"; clearHash(); }
  let first = true;
  sb.auth.onAuthStateChange((event, session) => {
    const was = G.SESSION?.user?.id; G.SESSION = session;
    if(event === "SIGNED_IN" && session && session.provider_refresh_token && session.user?.app_metadata?.provider === "apple"){
      const tok = session.provider_refresh_token;
      setTimeout(() => { sb.rpc("apple_token_save", { p_token: tok }).then(() => {}, () => {}); }, 0);
    }
    if(event === "PASSWORD_RECOVERY"){ UI.auth = "reset"; S.status = "auth"; render(); return; }
    if(event === "SIGNED_OUT"){ G.db.reset(); unsubAll(); G.TRIBE = null; SUP.list = null; SUP.nagged = false; G.PLAN = null; Object.assign(S, EMPTY()); store.del("ht-tribe"); store.set("ht-tribes","[]"); try { Object.keys(localStorage).filter(k => /^ht-(me-|last-|view|snap-)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch(e){} UI.view = "today"; UI.auth = "signin"; S.status = "auth"; render(); return; }
    if(event === "TOKEN_REFRESHED" || event === "USER_UPDATED") return;
    if(session && (first || session.user.id !== was)){ first = false; setTimeout(afterLogin, 0); return; }
    if(!session && first){ first = false;
      const h = (location.hash||"").slice(1);
      if(h === "sample"){ clearHash(); connect("SAMPLE"); return; }
      if(h === "create" || h === "join"){ UI.onboard = h; clearHash(); UI.auth = "signup"; }
      S.status = "auth"; render();
    }
  });
  document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible" && G.TRIBE && G.TRIBE !== "SAMPLE"){ G.db.refresh(); loadPlan(G.TRIBE); loadTickets(); loadLogins(G.TRIBE); } });
}
