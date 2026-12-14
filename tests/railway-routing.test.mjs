import assert from "node:assert/strict";
import test from "node:test";
import { classifyRequest, hasProxySecret } from "../scripts/railway-routing.mjs";

test("each Railway service exposes its intended routes", () => {
  assert.equal(classifyRequest("backend", "GET", "/"), "missing");
  assert.equal(classifyRequest("backend", "POST", "/api/auth/sign-in/email"), "protected-api");
  assert.equal(classifyRequest("frontend", "POST", "/api/auth/sign-in/email"), "relay");
  assert.equal(classifyRequest("frontend", "GET", "/acme/workforce/roster"), "render");
  assert.equal(classifyRequest("frontend", "GET", "/contact"), "missing");
  assert.equal(classifyRequest("frontend", "GET", "/_next/static/chunk.js"), "render");
  assert.equal(classifyRequest("marketing", "GET", "/app"), "frontend-link");
  assert.equal(classifyRequest("marketing", "GET", "/acme/workforce"), "missing");
  assert.equal(classifyRequest("marketing", "POST", "/api/suite"), "missing");
  assert.equal(classifyRequest("marketing", "POST", "/api/contact"), "relay");
  assert.equal(classifyRequest("marketing", "GET", "/api/contact"), "missing");
  assert.equal(classifyRequest("marketing", "GET", "/platform"), "render");
  for (const service of ["backend", "frontend", "marketing"]) {
    assert.equal(classifyRequest(service, "HEAD", "/api/health"), "health");
  }
});

test("private APIs require the configured relay credential", () => {
  const expected = "test-only-proxy-secret-32-characters";
  assert.equal(hasProxySecret(undefined, expected), false);
  assert.equal(hasProxySecret([expected], expected), false);
  assert.equal(hasProxySecret(expected.slice(1), expected), false);
  assert.equal(hasProxySecret(expected.replace("t", "z"), expected), false);
  assert.equal(hasProxySecret(expected, expected), true);
});
