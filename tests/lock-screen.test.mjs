import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clearPlainLocalData, plainLocalDataPrefixes } from "../src/lib/local-data.ts";

// Server and component sources need packages that may not be installed locally, so they are read as text.
const read = (path) => readFileSync(path, "utf8");
const shell = read("src/prototype/mobile/shell.tsx");
const store = read("src/prototype/store.tsx");
const home = read("src/prototype/mobile/home.tsx");
const access = read("src/server/secure-access.ts");

test("no simulated PIN screen or client-only lock state remains", () => {
  assert.doesNotMatch(shell, /LockScreen|any four digits|Prototype: any/i);
  assert.doesNotMatch(store, /setLocked|\[locked,/);
  assert.doesNotMatch(home, /setLocked/);
  assert.match(home, /vardren:lock/, "Lock session still goes through the server-enforced lock");
});

test("no client code can mark a session unlocked without the server", () => {
  for (const path of ["src/prototype/mobile/shell.tsx", "src/prototype/mobile/hub.tsx", "src/prototype/mobile/home.tsx", "src/components/secure-access/secure-access.tsx"]) {
    const source = read(path);
    assert.doesNotMatch(source, /setTimeout\([^)]*setLocked\(false\)/, path);
  }
  const component = read("src/components/secure-access/secure-access.tsx");
  assert.match(component, /await accessCall\("access\.unlock", \{ pin \}\); setLocked\(false\)/, "unlock happens only after the server accepts the PIN");
});

test("PIN attempts are counted atomically before the PIN is compared", () => {
  assert.match(access, /UPDATE vardren_pins SET failed=failed\+1 WHERE user_id=\? AND \(locked_until IS NULL OR locked_until<=\?\) RETURNING failed/);
  const start = access.indexOf("async function verifyPin");
  const body = access.slice(start, access.indexOf("/** Sensitive administrative actions"));
  assert.ok(body.indexOf("RETURNING failed") < body.indexOf("timingSafeEqual"), "attempt is reserved before comparison");
  assert.match(body, /attempt > MAX_FAILURES/, "attempts beyond the limit are refused unchecked");
  assert.doesNotMatch(body, /Number\(row\.failed\)/, "the failure count is never read-modify-written from a stale row");
});

test("six-digit PINs are stored as salted scrypt hashes and a locked session is refused on the server", () => {
  assert.match(access, /scrypt\(pin, salt, 32/);
  assert.match(access, /\^\\d\{6\}\$/);
  const context = read("src/server/context.ts");
  assert.match(context, /isSessionLocked\(String\(session\.session\.id\)\)\) throw new HttpError\(423/);
});

test("sign-out removes plain-text drafts but not queued writes", () => {
  const data = new Map([["vardren.incident-draft", "x"], ["vardren.chat.draft.c1", "y"], ["vardren.chat.outbox.u1", "queued"], ["vardren.theme", "z"]]);
  const storage = { get length() { return data.size; }, key: (i) => [...data.keys()][i] ?? null, removeItem: (k) => data.delete(k) };
  clearPlainLocalData(storage);
  assert.deepEqual([...data.keys()].sort(), ["vardren.chat.outbox.u1", "vardren.theme"]);
  assert.ok(plainLocalDataPrefixes.every((p) => !p.includes("outbox")));
  assert.match(read("src/services/api/index.ts"), /clearPlainLocalData\(\)/);
});
