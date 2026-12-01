// React hooks over the shared queries (TanStack Query). Both apps wrap their tree in a QueryClientProvider.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Api } from "./client.ts";
import { keys, queries } from "./queries.ts";

export const useMemberships = (api: Api, userId: string | null | undefined) =>
  useQuery({ ...queries.memberships(api, userId || ""), enabled: !!userId });
export const usePlan = (api: Api, code: string | null | undefined) =>
  useQuery({ ...queries.plan(api, code || ""), enabled: !!code });
export const useAnnouncements = (api: Api) => useQuery(queries.announcements(api));
export const useTickets = (api: Api, enabled = true) => useQuery({ ...queries.tickets(api), enabled });
export const useTermsAccepted = (api: Api, userId: string | null | undefined) =>
  useQuery({ ...queries.terms(api, userId || ""), enabled: !!userId });

export function useCreateFamily(api: Api, userId: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { name: string; you: string }) => api.createFamily(v), onSuccess: () => qc.invalidateQueries({ queryKey: keys.memberships(userId) }) });
}
export function useJoinFamily(api: Api, userId: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (code: string) => api.joinFamily(code), onSuccess: () => qc.invalidateQueries({ queryKey: keys.memberships(userId) }) });
}
export function useLeaveFamily(api: Api, userId: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (code: string) => api.leaveFamily(code), onSuccess: () => qc.invalidateQueries({ queryKey: keys.memberships(userId) }) });
}
export function useCreateTicket(api: Api) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { input: { subject?: string; body: string; category?: string }; family: string | null; context?: Record<string, unknown> }) => api.createTicket(v.input, v.family, v.context),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.tickets() })
  });
}
