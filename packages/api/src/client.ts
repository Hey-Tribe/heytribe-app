// createApi(supabaseClient): the database calls the web app and the phone app share, so both read and
// write a family the same way. Every function throws an Error with a readable message on failure.
import type { SupabaseClient } from "@supabase/supabase-js";
import { NewFamily, TicketInput, familyCode, TERMS_VERSION, PRIVACY_VERSION, SAMPLE } from "@heytribe/shared";
import type { Database } from "@heytribe/shared";

type Client = SupabaseClient<Database>;
export type Membership = { tribe_code: string; member_id: string | null; role: string; status: string; removed_at: string | null; name: string | null };
export type Plan = { status: string; trial_ends_at: string | null; current_period_end: string | null; stripe_customer_id: string | null; stripe_subscription_id: string | null };
export type Announcement = { id: string; title: string; body: string | null; link: string | null };
export type Ticket = { id: string; number: number; subject: string; status: string; updated_at: string; last_from: string | null; team_last_at: string | null; customer_seen_at: string | null };

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export function createApi(sb: Client) {
  const db = sb as any; // RPC and join shapes beyond what the generated types describe
  return {
    client: sb,
    /** Families this person belongs to (active and pending). */
    async memberships(userId: string): Promise<Membership[]> {
      const rows = check(await db.from("memberships").select("tribe_code, member_id, role, status, removed_at, tribes(name)").eq("user_id", userId)) as any[];
      return (rows || []).map(m => ({ tribe_code: m.tribe_code, member_id: m.member_id, role: m.role, status: m.status, removed_at: m.removed_at, name: m.tribes?.name ?? null }));
    },
    /** Start a family (the database gives every new family the free trial). Returns its code and your member id. */
    async createFamily(input: { name: string; you: string }): Promise<{ code: string; memberId: string | null }> {
      const v = NewFamily.parse(input);
      const data = check(await db.rpc("create_tribe", { p_name: v.name, p_you: v.you })) as { code: string; member_id?: string };
      return { code: data.code, memberId: data.member_id ?? null };
    },
    /** Ask to join with an invite code. false when no family has that code. */
    async joinFamily(code: string): Promise<boolean> {
      const c = familyCode.parse(code);
      return !!check(await db.rpc("join_tribe", { p_code: c }));
    },
    async leaveFamily(code: string): Promise<void> {
      if (code === SAMPLE) return;
      check(await db.rpc("leave_tribe", { p_code: code }));
    },
    /** Which member of the family this login is. */
    async setMe(code: string, memberId: string): Promise<void> {
      if (code === SAMPLE) return;
      check(await db.rpc("set_me", { p_code: code, p_member: memberId }));
    },
    /** The family's subscription (trial, active, canceled), or null. */
    async plan(code: string): Promise<Plan | null> {
      return check(await db.from("subscriptions").select("status, trial_ends_at, current_period_end, stripe_customer_id, stripe_subscription_id").eq("tribe_code", code).maybeSingle()) as Plan | null;
    },
    async announcements(): Promise<Announcement[]> {
      return (check(await db.from("announcements").select("id, title, body, link").eq("active", true).order("created_at", { ascending: false }).limit(3)) || []) as Announcement[];
    },
    async tickets(): Promise<Ticket[]> {
      return (check(await db.from("tickets").select("id, number, subject, status, updated_at, last_from, team_last_at, customer_seen_at").order("updated_at", { ascending: false }).limit(20)) || []) as Ticket[];
    },
    /** Send a message to support. Returns the request number. */
    async createTicket(input: { subject?: string; body: string; category?: string }, family: string | null, context: Record<string, unknown> = {}): Promise<number | null> {
      const v = TicketInput.parse(input);
      const data = check(await db.rpc("create_ticket", { p_subject: v.subject, p_body: v.body, p_category: v.category, p_tribe: family && family !== SAMPLE ? family : null, p_context: context }));
      return (data && (data as any).number) ?? null;
    },
    /** Has this person agreed to the current Terms and Privacy Policy? */
    async termsAccepted(): Promise<boolean> {
      const rows = check(await db.from("terms_acceptances").select("terms_version").eq("terms_version", TERMS_VERSION).eq("privacy_version", PRIVACY_VERSION).limit(1)) as unknown[];
      return (rows || []).length > 0;
    },
    async recordTerms(source: string): Promise<void> {
      const r = await db.from("terms_acceptances").insert({ terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, source });
      if (r.error && !/duplicate/i.test(r.error.message || "")) throw new Error(r.error.message);
    },
    async deletionPending(): Promise<boolean> {
      return check(await db.rpc("my_deletion_pending")) === true;
    },
    /** Deletes the account and everything only this person can see (runs on the server after a grace period). */
    async requestAccountDeletion(): Promise<void> {
      check(await db.rpc("request_account_deletion"));
    }
  };
}
export type Api = ReturnType<typeof createApi>;
