// TanStack Query keys and options, the same on the web and the phone, so a change made on one screen
// refreshes the others by key. Use with queryClient.fetchQuery(...) or useQuery(...).
import type { Api } from "./client.ts";

export const keys = {
  all: ["heytribe"] as const,
  memberships: (userId: string) => ["heytribe", "memberships", userId] as const,
  plan: (code: string) => ["heytribe", "plan", code] as const,
  announcements: () => ["heytribe", "announcements"] as const,
  tickets: () => ["heytribe", "tickets"] as const,
  terms: (userId: string) => ["heytribe", "terms", userId] as const,
  appVersion: (platform: string) => ["heytribe", "app-version", platform] as const,
};

export const queries = {
  memberships: (api: Api, userId: string) => ({ queryKey: keys.memberships(userId), queryFn: () => api.memberships(userId), staleTime: 30_000 }),
  plan: (api: Api, code: string) => ({ queryKey: keys.plan(code), queryFn: () => api.plan(code), staleTime: 60_000 }),
  announcements: (api: Api) => ({ queryKey: keys.announcements(), queryFn: () => api.announcements(), staleTime: 5 * 60_000 }),
  tickets: (api: Api) => ({ queryKey: keys.tickets(), queryFn: () => api.tickets(), staleTime: 15_000 }),
  terms: (api: Api, userId: string) => ({ queryKey: keys.terms(userId), queryFn: () => api.termsAccepted(), staleTime: Infinity }),
};
