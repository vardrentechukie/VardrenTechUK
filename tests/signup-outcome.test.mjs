import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterSignupFailure } from "../src/domain/signup-outcome.ts";
const { MfaEnrollmentRequired, PasswordChangeRequired } = { MfaEnrollmentRequired: class extends Error { code = "MFA_ENROLLMENT_REQUIRED"; }, PasswordChangeRequired: class extends Error {} };

test("a new account that has no authenticator yet goes to authenticator setup", () => {
  assert.equal(afterSignupFailure(new MfaEnrollmentRequired()), "enrol-authenticator");
});
test("any other error after sign-up is still reported as a failure", () => {
  assert.equal(afterSignupFailure(new Error("Account setup failed.")), "failed");
  assert.equal(afterSignupFailure(new PasswordChangeRequired()), "failed");
  assert.equal(afterSignupFailure("nope"), "failed");
});
test("sign-up routes enrolment to the authenticator step and never to the workspace", () => {
  const auth = readFileSync(new URL("../src/prototype/auth.tsx", import.meta.url), "utf8");
  const create = auth.slice(auth.indexOf("const createAccount"), auth.indexOf("const addFirstSite"));
  assert.match(create, /afterSignupFailure\(error\) === "enrol-authenticator"[^]*setStep\("device"\)/);
  // The only route into the workspace from sign-up is a completed sign-in, which the server refuses without an authenticator.
  assert.equal((create.match(/setStep\("site"\)/g) ?? []).length, 1);
  assert.match(auth, /Two-step sign-in is required for every Vardren account/);
});
test("the server still refuses the workspace until an authenticator is enrolled", () => {
  const ctx = readFileSync(new URL("../src/server/context.ts", import.meta.url), "utf8");
  assert.match(ctx, /if\(!user\.twoFactorEnabled\)throw new HttpError\(403,[^)]*MFA_ENROLLMENT_REQUIRED/);
});
test("the real MfaEnrollmentRequired error carries the code the sign-up screen recognises", () => {
  const contracts = readFileSync(new URL("../src/services/contracts.ts", import.meta.url), "utf8");
  assert.match(contracts, /class MfaEnrollmentRequired extends Error \{\s*readonly code = "MFA_ENROLLMENT_REQUIRED";/);
});
