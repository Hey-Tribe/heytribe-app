// Who is signed in, which families they belong to, which one is open, and which family member they are.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { SAMPLE } from "./config";
import { api, queryClient, queries, keys } from "./query";
import { identify, track } from "./telemetry";

export type Membership = { tribe_code: string; member_id: string | null; role: string; status: string; name: string };

type Ctx = {
  ready: boolean; session: Session | null;
  families: Membership[]; pending: Membership[];
  code: string | null; me: string | null; // open family, and my member id in it
  open: (code: string | null) => void;
  setMe: (memberId: string) => Promise<void>;
  reloadFamilies: () => Promise<void>;
  createFamily: (name: string, you: string) => Promise<string>;
  joinFamily: (code: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  leaveFamily: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  recordTerms: (source: "sign_up" | "prompt") => Promise<void>;
  needsTerms: boolean;
};
const C = createContext<Ctx | null>(null);
const KEY = "ht-tribe", ME = (c: string) => "ht-me-" + c;
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [rows, setRows] = useState<Membership[]>([]);
  const [code, setCode] = useState<string | null>(read(KEY));
  const [picked, setPicked] = useState<Record<string, string>>({}); // "this is me" chosen on this phone
  const [needsTerms, setNeedsTerms] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); identify(data.session?.user.id ?? null); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      setSession(s);
      if (e === "SIGNED_OUT") identify(null);
      if (e === "SIGNED_IN" && s) {
        identify(s.user.id);
        const method = (s.user.app_metadata && s.user.app_metadata.provider) || "email";
        if (Date.now() - new Date(s.user.created_at).getTime() < 600000) track("signed_up", { method });
        track("signed_in", { method });
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const reloadFamilies = useCallback(async () => {
    if (!session) return; // rows are ignored while signed out (see value below)
    if (await api.deletionPending().catch(() => false)) { await supabase.auth.signOut(); write(KEY, null); setCode(null); setRows([]); return; }
    let rowsNow;
    try { rowsNow = await queryClient.fetchQuery({ ...queries.memberships(api, session.user.id), staleTime: 0 }); } catch { return; }
    const list = rowsNow.filter(m => !m.removed_at).map(m => ({
      tribe_code: m.tribe_code, member_id: m.member_id, role: m.role, status: m.status, name: m.name || "Your family",
    }));
    setRows(list);
    // open the remembered family if it's still ours, else the first active one
    setCode(cur => {
      const active = list.filter(m => m.status === "active");
      const next = cur === SAMPLE || active.some(m => m.tribe_code === cur) ? cur : active[0]?.tribe_code || null;
      write(KEY, next); return next;
    });
  }, [session]);

  // Terms: new accounts agreed on the sign-up screen; everyone else is asked once when the documents change.
  const checkTerms = useCallback(async () => {
    if (!session) return;
    let agreed = true;
    try { agreed = await api.termsAccepted(); } catch { agreed = true; }
    if (agreed) { setNeedsTerms(false); return; }
    const ever = await supabase.from("terms_acceptances").select("terms_version").limit(1);
    const fresh = Date.now() - new Date(session.user.created_at).getTime() < 864e5;
    if (!ever.error && !(ever.data || []).length && fresh) {
      await api.recordTerms("sign_up").catch(() => {});
      setNeedsTerms(false); return;
    }
    setNeedsTerms(true);
  }, [session]);

  // Both functions only set state after a server reply, never during the effect itself.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { reloadFamilies(); checkTerms(); }, [reloadFamilies, checkTerms]);

  // in the sample family you are Alex until you pick someone, as on the web
  const me = useMemo(() => !code ? null : picked[code] || rows.find(m => m.tribe_code === code)?.member_id || read(ME(code)) || (code === SAMPLE ? "alex" : null), [code, rows, picked]);

  const value = useMemo<Ctx>(() => ({
    ready, session, needsTerms: !!session && needsTerms,
    families: session ? rows.filter(m => m.status === "active") : [],
    pending: session ? rows.filter(m => m.status === "pending") : [],
    code, me,
    open: (c) => { write(KEY, c); setCode(c); },
    setMe: async (memberId) => {
      if (!code) return;
      write(ME(code), memberId); setPicked(p => ({ ...p, [code]: memberId }));
      if (session && code !== SAMPLE) await api.setMe(code, memberId);
    },
    reloadFamilies,
    createFamily: async (name, you) => {
      const { code: c, memberId } = await api.createFamily({ name, you });
      if (memberId) write(ME(c), memberId);
      track("activated", { via: "created" }); track("trial_started", { source: "new_family" }); track("onboarding_completed", { via: "created" });
      queryClient.invalidateQueries({ queryKey: keys.all });
      await reloadFamilies(); write(KEY, c); setCode(c);
      return c;
    },
    joinFamily: async (c) => {
      const found = await api.joinFamily(c);
      if (found) { track("activated", { via: "joined" }); track("onboarding_completed", { via: "joined" }); }
      queryClient.invalidateQueries({ queryKey: keys.all });
      await reloadFamilies();
      return found;
    },
    signOut: async () => { await supabase.auth.signOut(); write(KEY, null); setCode(null); setRows([]); },
    leaveFamily: async () => {
      if (!code) return;
      if (session && code !== SAMPLE) await api.leaveFamily(code);
      write(KEY, null); write(ME(code), null); setCode(null);
      await reloadFamilies();
    },
    // Marks the account for deletion (finished on the server), then signs out. Same as the web app.
    deleteAccount: async () => {
      await api.requestAccountDeletion();
      await supabase.auth.signOut(); write(KEY, null); setCode(null); setRows([]);
    },
    recordTerms: async (source) => {
      await api.recordTerms(source);
      setNeedsTerms(false);
    },
  }), [ready, session, needsTerms, rows, code, me, reloadFamilies]);

  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useSession() {
  const c = useContext(C);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}
