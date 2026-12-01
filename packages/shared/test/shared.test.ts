import { test } from "vitest";
import assert from "node:assert/strict";
import { EVENTS, distinctId, cleanProps, familyCode, NewFamily, BillingBody, APP_SLUG } from "../src/index.ts";

test("events are the shared list, ids are hey-tribe:<user>", () => {
  assert.equal(APP_SLUG, "hey-tribe");
  assert.equal(EVENTS.length, 11);
  assert.equal(distinctId("u1"), "hey-tribe:u1");
});
test("no personal details leave in event properties", () => {
  assert.deepEqual(cleanProps({ via: "created", email: "a@b.c", first_name: "A", n: 1, o: { x: 1 } as unknown }), { via: "created", n: 1 });
});
test("family codes are cleaned and checked", () => {
  assert.equal(familyCode.parse(" ab-cd 12 "), "ABCD12");
  assert.equal(familyCode.safeParse("ab").success, false);
});
test("new family needs a name and your name", () => {
  assert.equal(NewFamily.safeParse({ name: "The Ruiz", you: "Ana" }).success, true);
  assert.equal(NewFamily.safeParse({ name: " ", you: "Ana" }).success, false);
});
test("billing body defaults plan to month", () => {
  assert.equal(BillingBody.parse({ action: "checkout", code: "ABCD12", plan: "weird" }).plan, "month");
});
