// Talking to the server outside the family's documents: plan, logins, memberships, reminders, support, files.
import { S, G, UI, render, toast, closeSheet, store, meId, todayKey } from "./core.js";

export async function loadPlan(code){
  if(!G.sb || !G.SESSION || !code || code === "SAMPLE"){ G.PLAN = null; return; }
  const r = await G.sb.from("subscriptions").select("status, trial_ends_at, current_period_end, stripe_customer_id, stripe_subscription_id").eq("tribe_code", code).maybeSingle();
  if(G.TRIBE !== code) return;
  G.PLAN = r.error ? null : r.data;
  if(S.status === "ready") render();
}
export function loadBilling(){
  fetch("/api/billing").then(r => r.ok ? r.json() : {}).then(j => { G.BILLING = !!j.enabled; G.YEARLY_WEB = !!j.yearly; if(S.status === "ready") render(); }).catch(() => {});
}
export async function billingGo(action, plan, setBusy){
  if(!G.BILLING){ toast("Premium checkout opens soon."); return; }
  const tok = (await G.sb.auth.getSession()).data.session?.access_token;
  if(!tok || !G.TRIBE || G.TRIBE === "SAMPLE") return;
  setBusy && setBusy(true);
  try {
    const r = await fetch("/api/billing", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + tok }, body: JSON.stringify({ action, plan: plan === "year" ? "year" : "month", code: G.TRIBE, lang: (window.HTi18n && window.HTi18n.lang) || "en" }) });
    const j = await r.json().catch(() => ({}));
    if(r.ok && j.url){ closeSheet(); location.href = j.url; setTimeout(() => setBusy && setBusy(false), 4000); return; }
    toast(j.error || "Couldn't open checkout. Try again in a minute.");
  } catch(e){ toast("Couldn't open checkout. Check your connection."); }
  setBusy && setBusy(false);
}

export async function loadLogins(code){
  if(!G.sb || !G.SESSION || !code || code === "SAMPLE"){ G.LOGINS = []; return; }
  const r = await G.sb.rpc("tribe_logins", { p_code: code });
  if(G.TRIBE !== code) return;
  G.LOGINS = r.error ? [] : r.data;
  const me = G.LOGINS.find(l => l.is_me); if(me) G.MYROLE[code] = me.role;
  if(S.status === "ready") render();
}
export async function loadMemberships(){
  if(!G.SESSION) return [];
  const r = await G.sb.from("memberships").select("tribe_code, member_id, role, status, removed_at, tribes(name)").eq("user_id", G.SESSION.user.id);
  if(r.error) return null;
  G.PENDING = r.data.filter(m => m.status === "pending" && !m.removed_at).map(m => m.tribe_code);
  r.data.forEach(m => { G.MYROLE[m.tribe_code] = m.role; });
  const list = r.data.filter(m => m.status === "active").map(m => ({ code: m.tribe_code, name: m.tribes?.name || m.tribe_code, me: m.member_id }));
  store.set("ht-tribes", JSON.stringify(list.map(({code, name}) => ({ code, name }))));
  list.forEach(m => { if(m.me) store.set("ht-me-" + m.code, m.me); });
  return list;
}
export function setMe(code, memberId){
  store.set("ht-me-" + code, memberId);
  if(G.sb && G.SESSION && code !== "SAMPLE") G.sb.rpc("set_me", { p_code: code, p_member: memberId }).then(() => {}, () => {});
}
export async function manageLogin(u, action, role){
  const r = await G.sb.rpc("manage_login", { p_code: G.TRIBE, p_user: u, p_action: action, p_role: role || null });
  if(r.error){ toast(/at least one parent/.test(r.error.message||"") ? "A family needs at least one parent." : "Couldn't change that. Try again."); return; }
  closeSheet(); toast(action === "approve" ? "Approved" : action === "remove" ? "Removed" : "Updated"); loadLogins(G.TRIBE);
}

/* announcements from the HeyTribe team */
export async function loadAnnouncements(){
  if(!G.sb || !G.SESSION) return;
  const r = await G.sb.from("announcements").select("id, title, body, link").eq("active", true).order("created_at", { ascending: false }).limit(3);
  let gone = []; try { gone = JSON.parse(store.get("ht-ann-hide") || "[]"); } catch(e){}
  G.ANN = (r.data || []).filter(a => !gone.includes(a.id));
  if(S.status === "ready" && UI.view === "today") render();
}

/* reminders on this device (web push) */
export const REM = { ok: false, sub: null, ep: null, row: null, loaded: false };
export const REM_TYPES = [["plans","Plans"],["meds","Medicine"],["bills","Bills"],["school","School forms"],["countdowns","Big days"]];
export function remInit(){ REM.ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
const b64u = s => { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...b].map(c => c.charCodeAt(0))); };
export async function loadReminders(){
  if(!REM.ok || !G.SESSION){ REM.loaded = true; return; }
  try { const reg = await navigator.serviceWorker.ready; REM.sub = await reg.pushManager.getSubscription(); } catch(e){ REM.sub = null; }
  REM.ep = REM.sub ? REM.sub.endpoint : null;
  REM.row = null;
  if(REM.ep){ const r = await G.sb.from("push_subscriptions").select("id, prefs, tribe_code").eq("endpoint", REM.ep).maybeSingle(); REM.row = r.data || null; }
  REM.loaded = true; if(S.status === "ready" && UI.view === "family") render();
}
export async function remindersOn(){
  if(!REM.ok){ toast("This browser can't show reminders."); return; }
  const perm = await Notification.requestPermission();
  if(perm !== "granted"){ toast("Reminders are blocked. Allow notifications for HeyTribe in your settings."); return; }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u((window.HEYTRIBE || {}).vapidPublicKey) });
  const j = sub.toJSON();
  const row = { tribe_code: G.TRIBE, member_id: meId(), endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York", dead: false };
  const r = await G.sb.from("push_subscriptions").upsert(row, { onConflict: "endpoint" }).select("id, prefs, tribe_code").maybeSingle();
  if(r.error){ toast("Couldn't turn on reminders. Try again."); return; }
  REM.sub = sub; REM.ep = sub.endpoint; REM.row = r.data; toast("Reminders are on for this device"); render();
}
export async function remindersOff(){
  if(REM.ep) await G.sb.from("push_subscriptions").delete().eq("endpoint", REM.ep);
  if(REM.sub){ try { await REM.sub.unsubscribe(); } catch(e){} }
  REM.sub = null; REM.ep = null; REM.row = null; toast("Reminders are off for this device"); render();
}

/* support requests: families write in from the app; the team answers in admin.heytribe.app */
export const SUP = { list: null, nagged: false };
export const TK_CATS = [["question","Question"],["bug","Something's broken"],["billing","Billing"],["account","My account"],["idea","Idea"]];
export const tkUnread = t => t.team_last_at && (!t.customer_seen_at || new Date(t.team_last_at) > new Date(t.customer_seen_at));
export const tkState = t => t.status === "resolved" ? "Resolved" : tkUnread(t) ? "New reply" : t.last_from === "team" ? "Replied" : "We'll reply soon";
export async function loadTickets(){
  if(!G.sb || !G.SESSION){ SUP.list = null; return; }
  const r = await G.sb.from("tickets").select("id, number, subject, status, updated_at, last_from, team_last_at, customer_seen_at").order("updated_at", { ascending: false }).limit(20);
  if(r.error) return;
  SUP.list = r.data || [];
  const n = SUP.list.filter(tkUnread).length;
  if(n && !SUP.nagged){ SUP.nagged = true; setTimeout(() => toast(n === 1 ? "Support replied to your request" : "Support replied to your requests"), 1500); }
  if(S.status === "ready" && UI.view === "family") render();
}

export function exportData(){
  const out = { exported_at: new Date().toISOString(), family: S.tribe?.name || "", code: G.TRIBE, members: S.members, events: S.events, chores: S.chores, lists: S.items, dinners: S.meals, fridge_notes: S.notes, poll: S.poll, baby_log: S.baby, routines: S.routines, medicine: S.meds, health: S.health, contacts: S.contacts, school: S.school, home: S.home, documents: S.docs.map(d => { const x = {...d}; delete x.file; return x; }), trips: S.trips, countdowns: S.countdowns, sitter_info: S.sitter };
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "heytribe-" + (S.tribe?.name || G.TRIBE || "family").toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + todayKey() + ".json";
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast("Downloaded");
}
