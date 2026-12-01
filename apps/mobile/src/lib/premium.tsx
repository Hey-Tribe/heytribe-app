// Premium: the family's plan (from the subscriptions table) and in-app purchase on both stores.
// After a purchase or restore, iPhone sends the signed StoreKit transaction to /api/apple-verify and Android sends
// the Google Play purchase token to /api/google-verify; the server confirms it with the store and saves it.
// Both stores use the same product ids (app.heytribe.premium.monthly / .yearly).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import * as IAP from "expo-iap";
import { supabase } from "./supabase";
import { useSession } from "./session";
import { api } from "./query";
import { SAMPLE, SITE } from "./config";

export const IAP_IDS = { month: "app.heytribe.premium.monthly", year: "app.heytribe.premium.yearly" } as const;
type PlanKey = keyof typeof IAP_IDS;
const isPremiumId = (id?: string | null) => !!id && (Object.values(IAP_IDS) as string[]).includes(id);
export type Plan = { status: string; trial_ends_at: string | null; current_period_end: string | null; stripe_customer_id: string | null; stripe_subscription_id: string | null };

type Ctx = {
  plan: Plan | null; premium: boolean; limited: boolean; billing: boolean; trialDays: number; appleSub: boolean; storeSub: boolean;
  price: (k: PlanKey) => string;
  buy: (k: PlanKey) => Promise<"ok" | "cancel" | string>;
  restore: () => Promise<boolean>;
  manage: () => Promise<void>;
  reload: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);

export function PremiumProvider({ children }: { children: React.ReactNode }) {
  const { session, code } = useSession();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [trialDays, setTrialDays] = useState(0);
  const [products, setProducts] = useState<Record<string, { displayPrice: string; offerToken?: string }>>({});

  const reload = useCallback(async () => {
    if (!session || !code || code === SAMPLE) { setPlan(null); return; }
    const p = (await api.plan(code).catch(() => null)) as Plan | null;
    setPlan(p);
    setTrialDays(p?.trial_ends_at ? Math.ceil((new Date(p.trial_ends_at).getTime() - Date.now()) / 864e5) : 0);
  }, [session, code]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { reload(); }, [reload]);

  const send = useCallback(async (jws: string, quiet: boolean): Promise<true | string> => {
    const tok = (await supabase.auth.getSession()).data.session?.access_token;
    if (!tok || !code || code === SAMPLE) return "Sign in first.";
    const route = Platform.OS === "android" ? "/api/google-verify" : "/api/apple-verify";
    const body = Platform.OS === "android" ? { token: jws, code } : { jws, code };
    const r = await fetch(SITE + route, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + tok }, body: JSON.stringify(body) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r && r.ok) { await reload(); return true; }
    return quiet ? "" : j.error || "Couldn't confirm your purchase. Try Restore purchases in a minute.";
  }, [code, reload]);

  // Connect to the store once, load prices, and confirm any purchase that finishes in the background (renewals, Ask to Buy, pending payments).
  useEffect(() => {
    if (Platform.OS !== "ios" && Platform.OS !== "android") return;
    let alive = true;
    const sub = IAP.purchaseUpdatedListener(async p => {
      if (!isPremiumId(p.productId) || !p.purchaseToken) return;
      if ((await send(p.purchaseToken, true)) === true) await IAP.finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
    });
    (async () => {
      try {
        await IAP.initConnection();
        const list = (await IAP.fetchProducts({ skus: Object.values(IAP_IDS), type: "subs" })) || [];
        const out: Record<string, { displayPrice: string; offerToken?: string }> = {};
        (list as any[]).forEach(p => {
          const k = (Object.keys(IAP_IDS) as PlanKey[]).find(x => IAP_IDS[x] === p.id); if (!k) return;
          // Google Play needs the base plan's offer token to buy a subscription
          const offerToken = p.subscriptionOfferDetailsAndroid?.[0]?.offerToken ?? p.subscriptionOffers?.[0]?.offerTokenAndroid ?? undefined;
          out[k] = { displayPrice: p.displayPrice, offerToken };
        });
        if (alive) setProducts(out);
      } catch { /* store not reachable: Premium simply isn't offered */ }
    })();
    return () => { alive = false; sub.remove(); };
  }, [send]);

  const value = useMemo<Ctx>(() => {
    const premium = code === SAMPLE || !plan || ["active", "comped", "past_due"].includes(plan.status) || (plan.status === "trialing" && trialDays > 0);
    const billing = !!(products.month || products.year);
    return {
      plan, premium, billing, trialDays, limited: billing && !premium,
      appleSub: String(plan?.stripe_subscription_id || "").startsWith("apple:"),
      storeSub: /^(apple|google):/.test(String(plan?.stripe_subscription_id || "")),
      price: k => products[k]?.displayPrice || (k === "year" ? "$39.99" : "$4.99"),
      buy: async k => {
        if (!products[k]) return Platform.OS === "android" ? "Premium isn't available in Google Play yet." : "Premium isn't available in the App Store yet.";
        if (!session || !code || code === SAMPLE) return "Sign in first.";
        try {
          const offer = products[k].offerToken;
          const r = await IAP.requestPurchase({ type: "subs", request: {
            apple: { sku: IAP_IDS[k], appAccountToken: session.user.id },
            // obfuscatedAccountId ties the Play purchase to this login, checked again on the server
            google: { skus: [IAP_IDS[k]], obfuscatedAccountId: session.user.id, ...(offer ? { subscriptionOffers: [{ sku: IAP_IDS[k], offerToken: offer }] } : {}) },
          } });
          const p = (Array.isArray(r) ? r[0] : r) as IAP.Purchase | null;
          if (!p?.purchaseToken) return "cancel";
          const ok = await send(p.purchaseToken, false);
          if (ok === true) { await IAP.finishTransaction({ purchase: p, isConsumable: false }).catch(() => {}); return "ok"; } // "subscribed" is sent by the server once the store confirms it
          return ok;
        } catch (e: any) {
          if (e?.code === IAP.ErrorCode.UserCancelled || /cancel/i.test(String(e?.message))) return "cancel";
          return "The purchase didn't go through. You haven't been charged.";
        }
      },
      restore: async () => {
        let found = false;
        try {
          await IAP.restorePurchases().catch(() => {});
          const list = (await IAP.getAvailablePurchases()) || [];
          for (const p of list) if (isPremiumId(p.productId) && p.purchaseToken && (await send(p.purchaseToken, true)) === true) found = true;
        } catch { /* nothing to restore */ }
        return found;
      },
      manage: async () => { await IAP.deepLinkToSubscriptions().catch(() => {}); },
      reload,
    };
  }, [plan, trialDays, products, session, code, send, reload]);

  return <C.Provider value={value}>{children}</C.Provider>;
}

export function usePremium() {
  const c = useContext(C);
  if (!c) throw new Error("usePremium outside PremiumProvider");
  return c;
}
