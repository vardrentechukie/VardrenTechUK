import test from "node:test";
import assert from "node:assert/strict";

/** The shared request guards every API route relies on: body size limits and the same-origin check. */
const { readLimitedBody } = await import("../../src/server/http.ts");
const { verifySameOrigin } = await import("../../src/server/auth-session.ts");

const post = (body, headers = {}) => new Request("https://app.invalid/api/x", { method: "POST", body, headers });

test("a body within the limit is returned whole", async () => {
  const bytes = await readLimitedBody(post("hello"), 100);
  assert.equal(new TextDecoder().decode(bytes), "hello");
});

test("a declared length over the limit is refused before reading", async () => {
  await assert.rejects(() => readLimitedBody(post("x", { "content-length": "5000" }), 100), (error) => error.status === 413);
});

test("a body that streams past the limit is refused even without a content-length", async () => {
  const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(80)); controller.enqueue(new Uint8Array(80)); controller.close(); } });
  const request = new Request("https://app.invalid/api/x", { method: "POST", body: stream, duplex: "half" });
  await assert.rejects(() => readLimitedBody(request, 100), (error) => error.status === 413);
});

test("an empty body is an empty array", async () => {
  assert.equal((await readLimitedBody(new Request("https://app.invalid/api/x", { method: "POST" }), 100)).length, 0);
});

test("same-origin check: only the application's own origin passes", () => {
  process.env.BETTER_AUTH_URL = "https://app.invalid";
  delete process.env.BETTER_AUTH_TRUSTED_ORIGINS;
  assert.doesNotThrow(() => verifySameOrigin(post("x", { origin: "https://app.invalid", "sec-fetch-site": "same-origin" })));
  for (const headers of [{}, { origin: "https://evil.example" }, { origin: "https://app.invalid", "sec-fetch-site": "cross-site" }, { origin: "null" }]) {
    assert.throws(() => verifySameOrigin(post("x", headers)), (error) => error.status === 403, JSON.stringify(headers));
  }
});
