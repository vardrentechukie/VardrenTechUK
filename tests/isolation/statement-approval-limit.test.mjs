import test from "node:test";
import assert from "node:assert/strict";
import { fakeDb } from "../support/fake-db.mjs";

/** The public witness-approval endpoint is throttled per link, before it touches the statements. */
const { POST } = await import("../../src/app/api/statement-approval/route.ts");
const token = "a".repeat(64);
const call = () => POST(new Request("https://app.invalid/api/statement-approval", { method: "POST", headers: { origin: "https://app.invalid", "content-type": "application/json", "sec-fetch-site": "same-origin" }, body: JSON.stringify({ action: "view", token }) }));
process.env.BETTER_AUTH_URL = "https://app.invalid";
const db = fakeDb({ statement_approvals: [] });
globalThis.__vardrenTestDb = db;
const reads = () => db.store.log.filter((entry) => entry.table === "statement_approvals").length;

test("a link within its limit reaches the lookup", async () => {
  globalThis.__vardrenAuthGet = async () => ({ attempts: 1 });
  const response = await call();
  assert.equal(response.status, 404, "unknown link: normal expired message");
  assert.equal(reads(), 1);
});

test("a link over its hourly limit is refused with 429 before any lookup", async () => {
  globalThis.__vardrenAuthGet = async () => ({ attempts: 61 });
  const before = reads();
  const response = await call();
  assert.equal(response.status, 429);
  assert.equal(reads(), before, "no database lookup for a throttled link");
});

test.after(() => { delete globalThis.__vardrenAuthGet; delete globalThis.__vardrenTestDb; });
