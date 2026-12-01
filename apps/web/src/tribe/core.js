// HeyTribe app core: helpers, the shared state, the Supabase data layer and the render loop.
// The state is plain objects (S for the family's data, UI for what's on screen, G for everything else).
// Code changes them and calls render(); the React tree re-reads them on every render.

/* ---------- helpers ---------- */
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const pad = n => String(n).padStart(2,"0");
export const ymd = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
export const fromYmd = s => { const [y,m,d] = String(s).split("-").map(Number); return new Date(y||1970, (m||1)-1, d||1); };
export const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
export const monday = d => { const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; };
export const nowMin = () => { const d = new Date(); return d.getHours()*60+d.getMinutes(); };
export const todayKey = () => ymd(new Date());
export const fmtT = m => { m = Number(m)||0; let h = Math.floor(m/60), mm = m%60; const ap = h>=12 && h<24 ? "pm" : "am"; h = h%12||12; return h+(mm?":"+pad(mm):"")+ap; };
export const toHHMM = m => pad(Math.floor(m/60))+":"+pad(m%60);
export const fromHHMM = s => { const [h,m] = String(s||"").split(":").map(Number); return (h||0)*60+(m||0); };
export const DOW = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
// one-letter weekday for small headers; Spanish uses its own letters (L M X J V S D)
export const lang = () => (typeof window !== "undefined" && window.HTi18n && window.HTi18n.lang) || "en";
export const dl = i => lang() === "es" ? "LMXJVSD"[i] : DOW[i][0];
export const DOW_LONG = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
export const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
export const dowIdx = d => (d.getDay()+6)%7;
export const uid = () => Math.random().toString(36).slice(2,10);
export const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch(e){} }, del(k){ try { localStorage.removeItem(k); } catch(e){} } };
export const monthKey = d => d.getFullYear()+"-"+pad(d.getMonth()+1);
export const daysIn = (y,m) => new Date(y,m+1,0).getDate();
export const dayDiff = (a,b) => Math.round((fromYmd(b)-fromYmd(a))/86400000);
export const fmtDay = k => { if(!k) return ""; const d = fromYmd(k); return MONTHS[d.getMonth()].slice(0,3)+" "+d.getDate()+(d.getFullYear()!==new Date().getFullYear()?", "+d.getFullYear():""); };
export const fmtDayW = k => k ? DOW[dowIdx(fromYmd(k))]+", "+fmtDay(k) : "";
export const rel = n => n===0?"today":n===1?"tomorrow":n===-1?"yesterday":n<0?(-n)+" days ago":"in "+n+" days";
export const money = n => { const v = Number(n)||0; return "$"+v.toLocaleString("en-US",{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2}); };
export function parseClock(s){ const m = String(s).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(a|am|p|pm)?\.?$/i); if(!m) return null; let h=+m[1], mm=+(m[2]||0); const ap=(m[3]||"").toLowerCase(); if(h>23||mm>59) return null; if(ap.startsWith("p")&&h<12) h+=12; if(ap.startsWith("a")&&h===12) h=0; return toHHMM(h*60+mm); }
export const COLORS = ["sage","blue","rose","olive","sand"];
export const okColor = c => COLORS.includes(c) ? c : "sage";
export const okHex = (c, f) => /^#[0-9a-fA-F]{6}$/.test(String(c)) ? c : f;
export const SKINS = ["#F1C9A5","#E2B48C","#D9A27A","#C98E66","#9C6B4A","#6E4A33"];
export const HAIRS = ["#1C1A1A","#3B2A22","#6E4A30","#8A6142","#C9A15E","#9A9A9A"];
export const hash = s => { let h = 0; for(const c of String(s)) h = (h*31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

/* ---------- config ---------- */
export const CFG = () => (typeof window !== "undefined" && window.HEYTRIBE) || {};
// Dates of the current Terms and Privacy Policy. Change these when either page changes and everyone is asked to agree again.
export { TERMS_VERSION, PRIVACY_VERSION } from "@heytribe/shared/constants";
export const SAMPLE_BASE = "2026-10-09";
export function applyTheme(){
  const t = store.get("ht-theme") || "auto";
  const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const m = document.querySelector('meta[name="theme-color"]'); if(m) m.content = dark ? "#151B1F" : "#FBFCFA";
}

/* ---------- state ---------- */
export const EMPTY = () => ({ usage:{}, custody:null, members:[], events:[], chores:[], items:[], meals:{}, notes:[], poll:null, baby:{}, routines:[], meds:[], health:[], contacts:[], school:[], home:[], docs:[], trips:[], countdowns:[], sitter:{}, tribe:null });
export const S = Object.assign({ status:"loading" }, EMPTY());
export const VIEWS = ["today","calendar","chores","lists","menu","baby","fridge","routines","health","school","sitter","home","docs","trips","trip","contacts","kid","family"];
export const UI = { view:"today", calDay: todayKey(), choreMember:null, list:"Groceries", mealWeek:0, calWeek:0, who:null, trip:null, kid:null, onboard:null, askWho:false };
// Everything else that changes while the app runs.
export const G = {
  sb: null, db: null, SESSION: null, OFFLINE: false, TRIBE: null, unsubs: [],
  PLAN: null, BILLING: false, YEARLY_WEB: false, PENDING: [], MYROLE: {}, LOGINS: [], ANN: [],
  sheet: null, sheetN: 0, toast: null, INSTALL_EVT: null,
  errs: {}, busy: {}
};
// Form messages and busy buttons, by element id (the old code set these straight on the page).
export function setErr(id, text){ G.errs[id] = text || ""; render(); }
export function setBusy(id, label){ if(label) G.busy[id] = label; else delete G.busy[id]; render(); }
export function initView(){
  const h = (location.hash||"").slice(1), sv = store.get("ht-view");
  UI.view = VIEWS.includes(h) && !["trip","kid"].includes(h) ? h : (VIEWS.includes(sv) && !["trip","kid"].includes(sv) ? sv : "today");
}
export const P = p => "tribes/"+G.TRIBE+"/"+p;
export const mem = id => S.members.find(m => m.id === id);
export const memName = id => id === "all" ? "Everyone" : (mem(id)?.name || "Someone");
export const sorted = arr => arr.slice().sort((a,b)=>(a.order??99)-(b.order??99) || String(a.name).localeCompare(String(b.name)));
export const meKey = () => "ht-me-"+G.TRIBE;
export const meId = () => { const id = store.get(meKey()); return mem(id) ? id : (S.members.find(m=>m.style!=="baby"&&m.style!=="kid")?.id || S.members[0]?.id || null); };
export const babyMember = () => S.members.find(m => m.style === "baby");
export const kids = () => sorted(S.members).filter(m => m.style==="kid" || m.style==="baby");
export const isParent = () => G.TRIBE === "SAMPLE" || G.MYROLE[G.TRIBE] !== "family";

export function knownTribes(){ try { const a = JSON.parse(store.get("ht-tribes")||"[]"); return Array.isArray(a) ? a.filter(t=>t && typeof t.code==="string") : []; } catch(e){ return []; } }
export function rememberTribe(code, name){ const all = knownTribes(), old = all.find(t=>t.code===code); const a = all.filter(t=>t.code!==code); a.unshift({ code, name: name || old?.name || code }); store.set("ht-tribes", JSON.stringify(a.slice(0,8))); }
export function forgetTribe(code){ store.set("ht-tribes", JSON.stringify(knownTribes().filter(t=>t.code!==code))); }
export function clearHash(){ try { history.replaceState(null, "", location.pathname + location.search); } catch(e){} }

/* ---------- render loop ---------- */
let version = 0;
const listeners = new Set();
export function render(){ version++; listeners.forEach(l => l()); }
export const subscribe = l => { listeners.add(l); return () => listeners.delete(l); };
export const getVersion = () => version;

/* ---------- sheets and toasts ---------- */
// A sheet is a function that returns React elements; it runs on every render, so the sheet always shows the current state.
// openSheet replaces the open one; closeSheet removes it.
let SHEET_RETURN = null;
export const sheetOpen = () => !!G.sheet;
const closers = new Set();
export const onSheetClose = f => { closers.add(f); return () => closers.delete(f); };
export function openSheet(node, opts={}){
  if(typeof opts === "boolean") opts = { night: opts };
  if(!G.sheet) SHEET_RETURN = document.activeElement;
  closers.forEach(f => f()); closers.clear();
  G.sheet = { node, night: !!opts.night, cls: opts.cls || "", tag: opts.tag || opts.cls || "", n: ++G.sheetN };
  render();
}
export function closeSheet(){
  if(!G.sheet) return;
  closers.forEach(f => f()); closers.clear();
  G.sheet = null; render();
  const back = SHEET_RETURN; SHEET_RETURN = null;
  if(back && back.isConnected) setTimeout(() => { try { back.focus({ preventScroll: true }); } catch(e){} }, 0);
}
let toastT = 0;
export function toast(t){ G.toast = { text: t, n: (G.toast?.n || 0) + 1 }; render(); clearTimeout(toastT); toastT = setTimeout(() => { G.toast = null; render(); }, 2400); }

/* ---------- Supabase data layer ----------
   Keeps the app's simple document API (db.doc(path).set/update/delete, db.collection(path).add/onSnapshot)
   and stores everything in Supabase: one row per document in public.docs, live updates over Realtime.
   The SAMPLE tribe is read-only on the server, so changes there stay on this device. */
export const deepMerge = (a, b) => {
  const out = (a && typeof a === "object" && !Array.isArray(a)) ? { ...a } : {};
  for(const [k, v] of Object.entries(b || {})){
    if(v && typeof v === "object" && !Array.isArray(v)){
      if(v.__delete__ === true){ delete out[k]; continue; }
      out[k] = deepMerge(out[k], v);
    } else out[k] = v;
  }
  return out;
};
export const rid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).replace(/-/g, "").slice(0, 20);
export function shiftDates(obj, days){
  if(!days) return obj;
  const s = JSON.stringify(obj).replace(/\b(20\d\d)-(\d\d)-(\d\d)\b/g, (m, y, mo, d) => {
    const dt = new Date(+y, +mo - 1, +d + days);
    return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,"0")}-${String(dt.getDate()).padStart(2,"0")}`;
  });
  return JSON.parse(s);
}
export function makeDb(client){
  const T = { code:null, cols:new Map(), tribe:null, ready:null, channel:null, subs:new Set(), local:false, shift:0 };
  const parse = path => { const p = String(path).split("/"); return { code:p[1], col:p[2] || null, id:p[3] || null }; };
  const colMap = c => { if(!T.cols.has(c)) T.cols.set(c, new Map()); return T.cols.get(c); };
  const snapCol = c => ({ docs: [...colMap(c).entries()].map(([id, data]) => ({ id, data: () => data })) });
  const snapDoc = (c, id) => { const d = colMap(c).get(id); return { exists: !!d, id, data: () => d }; };
  const snapTribe = () => ({ exists: !!T.tribe, id: T.code, data: () => T.tribe });
  const notify = col => { for(const s of T.subs){ if(s.col === col || (col === "*")){ try { s.fire(); } catch(e){} } } };
  function teardown(){ if(T.channel){ try { client.removeChannel(T.channel); } catch(e){} } T.channel = null; T.cols = new Map(); T.tribe = null; T.code = null; T.ready = null; }
  function put(row){ const id = T.shift ? shiftDates({ v: row.id }, T.shift).v : row.id; colMap(row.col).set(id, T.shift ? shiftDates(row.data, T.shift) : row.data); }
  function ensure(code){
    if(T.code === code && T.ready) return T.ready;
    teardown(); T.code = code; T.local = code === "SAMPLE";
    T.shift = T.local ? Math.round((new Date(new Date().toDateString()) - new Date(SAMPLE_BASE + "T00:00:00")) / 864e5) : 0;
    T.ready = (async () => {
      const snapKey = "ht-snap-" + code, fromSnap = () => { try { const sn = JSON.parse(localStorage.getItem(snapKey) || "null"); if(!sn) return false; T.tribe = sn.tribe; sn.rows.forEach(put); G.OFFLINE = true; return true; } catch(e){ return false; } };
      const tr = await client.from("tribes").select("name, created_at").eq("code", code).maybeSingle();
      if(tr.error){ if(!T.local && fromSnap()) return; throw tr.error; }
      T.tribe = tr.data ? { name: tr.data.name } : null;
      const rows = [];
      for(let from = 0; ; from += 1000){
        const r = await client.from("docs").select("col, id, data").eq("tribe_code", code).range(from, from + 999);
        if(r.error){ if(!T.local && fromSnap()) return; throw r.error; }
        r.data.forEach(put); rows.push(...r.data);
        if(r.data.length < 1000) break;
      }
      G.OFFLINE = false;
      if(!T.local){ try { localStorage.setItem(snapKey, JSON.stringify({ tribe: T.tribe, rows, at: Date.now() })); } catch(e){} }
      if(!T.local){
        T.channel = client.channel("tribe-" + code)
          .on("postgres_changes", { event: "*", schema: "public", table: "docs", filter: "tribe_code=eq." + code }, p => {
            if(T.code !== code) return;
            if(p.eventType === "DELETE"){ const o = p.old || {}; if(o.col && o.id){ colMap(o.col).delete(o.id); notify(o.col); } }
            else { const n = p.new; put(n); notify(n.col); }
          })
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "tribes", filter: "code=eq." + code }, p => {
            if(T.code !== code) return; T.tribe = { name: p.new.name }; notify("__tribe");
          })
          .subscribe(status => {
            // live updates dropped: once the channel is back, reload so nothing missed in between stays stale
            if(status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") T.lost = true;
            else if(status === "SUBSCRIBED" && T.lost && T.code === code){ T.lost = false; setTimeout(() => { if(T.code === code) api.refresh(); }, 300); }
          });
      }
    })();
    return T.ready;
  }
  function listen(col, fire, onErr, code){
    const s = { col, fire }; T.subs.add(s);
    ensure(code).then(() => { if(T.subs.has(s)) fire(); }).catch(e => { if(onErr) onErr(e); });
    return () => T.subs.delete(s);
  }
  async function serverWrite(fn){
    if(T.local) return;
    const r = await fn();
    if(r && r.error) throw { code: r.error.code || "write_failed", message: r.error.message };
  }
  function docRef(path){
    const { code, col, id } = parse(path);
    if(!col){ // the tribe document itself
      return {
        get: async () => { await ensure(code); return snapTribe(); },
        onSnapshot: (cb, err) => listen("__tribe", () => cb(snapTribe()), err, code),
        update: async data => { T.tribe = { ...(T.tribe || {}), ...data }; notify("__tribe"); await serverWrite(() => client.from("tribes").update({ name: data.name }).eq("code", code)); }
      };
    }
    return {
      id,
      get: async () => { await ensure(code); return snapDoc(col, id); },
      onSnapshot: (cb, err) => listen(col, () => cb(snapDoc(col, id)), err, code),
      set: async data => { colMap(col).set(id, data); notify(col); await serverWrite(() => client.from("docs").upsert({ tribe_code: code, col, id, data })); },
      update: async data => { colMap(col).set(id, deepMerge(colMap(col).get(id), data)); notify(col); await serverWrite(() => client.rpc("doc_merge", { p_code: code, p_col: col, p_id: id, p_patch: data })); },
      delete: async () => { colMap(col).delete(id); notify(col); await serverWrite(() => client.from("docs").delete().match({ tribe_code: code, col, id })); }
    };
  }
  const api = {
    doc: docRef,
    collection(path){
      const { code, col } = parse(path);
      return {
        doc: (id) => docRef(`tribes/${code}/${col}/${id || rid()}`),
        add: async data => { const ref = docRef(`tribes/${code}/${col}/${rid()}`); await ref.set(data); return ref; },
        onSnapshot: (cb, err) => listen(col, () => cb(snapCol(col)), err, code)
      };
    },
    refresh(){ const c = T.code; if(!c) return; T.ready = null; const subs = [...T.subs]; teardown(); T.subs = new Set(subs); ensure(c).then(() => notify("*")).catch(()=>{}); },
    isLocal: () => T.local,
    reset: teardown
  };
  return api;
}

/* ---------- files: private bucket, one folder per tribe; shown through short-lived signed links ---------- */
const FILES = new Map();
export function fileUrl(id){
  if(!id) return "";
  const hit = FILES.get(id);
  if(hit && hit.exp > Date.now()) return hit.url;
  if(!hit || !hit.pending){
    FILES.set(id, { pending: true, url: hit?.url || "", exp: 0 });
    G.sb.storage.from("family-files").createSignedUrl(id, 3600).then(r => {
      if(r.data?.signedUrl){ FILES.set(id, { url: r.data.signedUrl, exp: Date.now() + 3300e3 }); render(); }
    }).catch(() => {});
  }
  return hit?.url || "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
}
export async function uploadFile(file){
  if(file.size > 20 * 1024 * 1024) throw { code: "too_big" };
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
  const path = `${G.TRIBE}/${rid()}.${ext}`;
  const r = await G.sb.storage.from("family-files").upload(path, file, { contentType: file.type || undefined, upsert: false });
  if(r.error) throw r.error;
  return { id: path, contentType: file.type };
}
/* Hey Tribe: the server builds the prompt from the note and family context */
export async function aiUnderstand(text, ctx, signal){
  const tok = G.SESSION?.access_token;
  if(!tok) throw { code: "sampling_disabled" };
  const r = await fetch("/api/heytribe", { method: "POST", signal, headers: { "content-type": "application/json", authorization: "Bearer " + tok }, body: JSON.stringify({ text, ctx }) });
  if(r.status === 501 || r.status === 404) throw { code: "sampling_disabled" };
  if(!r.ok) throw { code: "failed" };
  return r.json();
}

/* five tabs; every feature lives in one of three sections with its own short tab row */
export const GROUPS = {
  plan: { label:"Plan", icon:"cal", views:[["calendar","Calendar"],["lists","Lists"],["menu","Dinner"],["trips","Trips"]] },
  kids: { label:"Kids", icon:"smile", views:[["chores","Chores"],["routines","Routines"],["school","School"],["baby","Baby"]] },
  home: { label:"Home", icon:"home", views:[["home","Bills"],["health","Health"],["docs","Documents"],["contacts","Contacts"],["sitter","Sitter"]] }
};
export function groupOf(v){ if(v === "trip") return "plan"; return Object.keys(GROUPS).find(g => GROUPS[g].views.some(x => x[0] === v)) || null; }
export function lastIn(g){ const v = store.get("ht-last-"+g); return GROUPS[g].views.some(x=>x[0]===v) ? v : GROUPS[g].views[0][0]; }
export function go(v){ if(!VIEWS.includes(v) || v === "fridge") v = "today"; UI.view = v; if(!["trip","kid"].includes(v)) store.set("ht-view", v); const g = groupOf(v); if(g && v !== "trip") store.set("ht-last-"+g, v); window.scrollTo(0,0); render(); }
export function pickWho(pool, def){ pool = pool || S.members; if(!UI.who || !pool.some(m=>m.id===UI.who)) UI.who = (pool.find(m=>m.id===def) || pool[0] || {}).id || null; return UI.who; }
