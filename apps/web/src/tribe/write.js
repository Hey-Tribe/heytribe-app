// Saving changes. The screen shows a change right away; if saving fails, it says so and reloads what's really saved.
import { S, G, P, render, toast, todayKey } from "./core.js";

export function writeErr(e){
  toast(e && e.code==="quota_exceeded" ? "Storage is full. Delete old notes or items, then try again." : !navigator.onLine ? "You're offline, so that change wasn't saved. Try again when you're back online." : "Couldn't save that. Check your connection and try again.");
  if(G.db && G.TRIBE && G.TRIBE !== "SAMPLE") setTimeout(() => G.db.refresh(), 600);
}
export const W = {
  async set(path, data){ try { await G.db.doc(P(path)).set(data); return true; } catch(e){ writeErr(e); return false; } },
  async upd(path, data){ try { await G.db.doc(P(path)).update(data); return true; } catch(e){ writeErr(e); return false; } },
  async add(col, data){ try { await G.db.collection(P(col)).add(data); return true; } catch(e){ writeErr(e); return false; } },
  async del(path){ try { await G.db.doc(P(path)).delete(); return true; } catch(e){ writeErr(e); return false; } }
};
export function babyWrite(fn){
  const k = todayKey(), cur = (S.baby[k]?.entries || []).map(e=>({...e}));
  const next = fn(cur); S.baby[k] = { entries: next }; render();
  W.set("baby/"+k, { entries: next });
}
export function tripWrite(id, field, fn){
  const t = S.trips.find(x=>x.id===id); if(!t) return;
  const next = fn((t[field]||[]).map(x=>({...x}))); t[field] = next; render(); W.upd("trips/"+id, { [field]: next });
}
