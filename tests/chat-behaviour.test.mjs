import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pushWanted, searchTerm, SEND_LIMIT_PER_MINUTE } from "../src/domain/chat.ts";

const normal = { priority: "normal", kind: "message", mentioned: false };

test("critical messages, alerts and broadcasts always notify, whatever the setting", () => {
  for (const setting of ["all", "mentions", "urgent", "none"]) {
    assert.equal(pushWanted(setting, { ...normal, priority: "critical" }), true, setting);
    assert.equal(pushWanted(setting, { ...normal, kind: "broadcast", priority: "urgent" }), true, setting);
    assert.equal(pushWanted(setting, { ...normal, kind: "alert", priority: "critical" }), true, setting);
  }
});

test("muted members get nothing that is not critical", () => {
  assert.equal(pushWanted("none", { ...normal, priority: "urgent", mentioned: true }), false);
});

test("urgent-only ignores mentions, mentions-only ignores urgent, the default allows both", () => {
  assert.equal(pushWanted("urgent", { ...normal, mentioned: true }), false);
  assert.equal(pushWanted("urgent", { ...normal, priority: "urgent" }), true);
  assert.equal(pushWanted("mentions", { ...normal, priority: "urgent" }), false);
  assert.equal(pushWanted("mentions", { ...normal, mentioned: true }), true);
  assert.equal(pushWanted(undefined, { ...normal, mentioned: true }), true);
  assert.equal(pushWanted(null, { ...normal, priority: "urgent" }), true);
});

test("search terms are trimmed, collapsed and limited; very short ones are not searched", () => {
  assert.equal(searchTerm("  a "), null);
  assert.equal(searchTerm("   "), null);
  assert.equal(searchTerm("  gate   broken "), "gate broken");
  assert.equal(searchTerm("x".repeat(500))?.length, 100);
});

test("the send limit is a sensible positive number", () => assert.ok(SEND_LIMIT_PER_MINUTE >= 10 && SEND_LIMIT_PER_MINUTE <= 120));

test("the search migration is additive and does not touch applied migrations or drop anything", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261217030000_chat_search.sql", import.meta.url), "utf8").toLowerCase();
  assert.match(sql, /search_vector/);
  assert.match(sql, /using gin/);
  assert.doesNotMatch(sql, /\bdrop\b|\btruncate\b|\bdelete\b/);
});

test("the server limits sends, honours notification settings and filters search by readable channels", () => {
  const server = readFileSync(new URL("../src/server/chat.ts", import.meta.url), "utf8");
  assert.match(server, /SEND_LIMIT_PER_MINUTE/);
  assert.match(server, /pushWanted\(/);
  const search = server.slice(server.indexOf('case "chat.search"'), server.indexOf('case "chat.notify"'));
  assert.match(search, /chatAction\(ctx, "chat\.channels"/, "search must start from the channels this person may read");
  assert.match(search, /eq\("organization_id", ctx\.organization\.id\)/);
  assert.match(search, /is\("withdrawn_at", null\)/);
});
