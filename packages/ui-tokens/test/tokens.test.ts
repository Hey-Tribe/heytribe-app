import { test } from "vitest";
import assert from "node:assert/strict";
import { light, dark, cssVariables, MEMBER_COLORS, member } from "../src/index.ts";

test("light and dark themes have the same tokens", () => {
  assert.deepEqual(Object.keys(dark).sort(), Object.keys(light).sort());
  for (const v of [...Object.values(light), ...Object.values(dark)]) assert.match(v, /^#[0-9A-F]{6}$/i);
});
test("every member colour has a light, dark and dot shade", () => {
  for (const c of MEMBER_COLORS) for (const set of [member.light, member.dark, member.dot]) assert.ok(set[c], c);
});
test("css variables are kebab-case", () => {
  assert.match(cssVariables(), /--ht-sage-btn: #527F6D;/);
});
