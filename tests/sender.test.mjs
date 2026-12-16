import test from "node:test";
import assert from "node:assert/strict";
import { isSender, sameSender } from "../src/domain/sender.ts";

test("two accounts with the same display name are different senders", () => {
  const a = { from: "Kyle Robb", fromId: "u1" }, b = { from: "Kyle Robb", fromId: "u2" };
  assert.equal(isSender(a, { id: "u1", name: "Kyle Robb" }), true);
  assert.equal(isSender(b, { id: "u1", name: "Kyle Robb" }), false);
  assert.equal(sameSender(a, b), false);
  assert.equal(sameSender(a, { ...a }), true);
});
test("old messages without an id fall back to the display name", () => {
  assert.equal(isSender({ from: "Sam" }, { id: "u9", name: "Sam" }), true);
  assert.equal(isSender({ from: "Sam" }, { id: "u9", name: "Ann" }), false);
  assert.equal(sameSender({ from: "Sam" }, { from: "Sam", fromId: "u1" }), true);
});

import { isMentioned } from "../src/domain/sender.ts";

test("mentions match by account id when present", () => {
  const me = { id: "u1", name: "Kyle Robb" };
  assert.equal(isMentioned({ mentions: ["Kyle Robb"], mentionIds: ["u2"] }, me), false);
  assert.equal(isMentioned({ mentions: ["Kyle Robb"], mentionIds: ["u1"] }, me), true);
  assert.equal(isMentioned({ mentions: ["Kyle Robb"] }, me), true);
});
