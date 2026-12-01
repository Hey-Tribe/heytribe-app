// TanStack Query for the app's server data (family list, plan, announcements, support requests), using the
// shared database calls (@heytribe/api) and the same query keys the phone app uses. The family's own
// documents stay on the live subscriptions in boot.jsx.
import { QueryClient } from "@tanstack/react-query";
import { createApi, queries, keys } from "@heytribe/api";
import { G } from "./core.js";

export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });
let cached = null, forClient = null;
// The shared API over the app's Supabase client (created in boot.jsx).
export function api() {
  if (!G.sb) return null;
  if (forClient !== G.sb) { cached = createApi(G.sb); forClient = G.sb; }
  return cached;
}
export { queries, keys };
// Fetch through the cache; null on any error so callers keep their old "couldn't load" behaviour.
// The app calls its loaders right after it changes something, so they read fresh (staleTime 0) by default;
// fetchQCached uses the shared staleTime (announcements).
export async function fetchQ(build, ...args) {
  const a = api(); if (!a) return null;
  try { return await queryClient.fetchQuery({ ...build(a, ...args), staleTime: 0 }); } catch (e) { return null; }
}
export async function fetchQCached(build, ...args) {
  const a = api(); if (!a) return null;
  try { return await queryClient.fetchQuery(build(a, ...args)); } catch (e) { return null; }
}
export const refresh = key => queryClient.invalidateQueries({ queryKey: key });
