import { test } from "vitest";
import assert from "node:assert/strict";
import { createApi, keys, queries } from "../src/index.ts";

// A tiny stand-in for the Supabase client that records each call.
function fake(results: Record<string, unknown>) {
  const calls: any[] = [];
  const chain = (table: string): any => {
    const q: any = { table, ops: [] as any[] };
    const self: any = new Proxy(q, { get: (t, k: string) => {
      if (k === "then") return (res: any) => res({ data: results[table] ?? null, error: null });
      if (k in t) return t[k];
      return (...a: any[]) => { t.ops.push([k, ...a]); return self; };
    } });
    calls.push(q); return self;
  };
  return { calls, client: { from: chain, rpc: async (fn: string, args: any) => { calls.push({ rpc: fn, args }); return { data: results[fn] ?? null, error: results.error ? { message: String(results.error) } : null }; } } };
}

test("createFamily checks the names and returns the new code", async () => {
  const f = fake({ create_tribe: { code: "ABC123", member_id: "m1" } });
  const api = createApi(f.client as any);
  assert.deepEqual(await api.createFamily({ name: " The Ruiz ", you: "Ana" }), { code: "ABC123", memberId: "m1" });
  assert.deepEqual(f.calls.at(-1), { rpc: "create_tribe", args: { p_name: "The Ruiz", p_you: "Ana" } });
  await assert.rejects(api.createFamily({ name: "", you: "Ana" }));
});
test("joinFamily cleans the code", async () => {
  const f = fake({ join_tribe: true });
  assert.equal(await createApi(f.client as any).joinFamily("abc-123"), true);
  assert.deepEqual(f.calls.at(-1).args, { p_code: "ABC123" });
});
test("memberships flattens the family name", async () => {
  const f = fake({ memberships: [{ tribe_code: "ABC123", member_id: "m1", role: "owner", status: "active", removed_at: null, tribes: { name: "Ruiz" } }] });
  const list = await createApi(f.client as any).memberships("u1");
  assert.equal(list[0].name, "Ruiz");
});
test("errors surface as readable Errors", async () => {
  const f = fake({ error: "too many requests" });
  await assert.rejects(createApi(f.client as any).requestAccountDeletion(), /too many/);
});
test("query keys are stable and shared", () => {
  assert.deepEqual(keys.plan("ABC123"), ["heytribe", "plan", "ABC123"]);
  const api = createApi(fake({}).client as any);
  assert.deepEqual(queries.memberships(api, "u1").queryKey, ["heytribe", "memberships", "u1"]);
});
