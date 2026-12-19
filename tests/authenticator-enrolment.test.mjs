import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { totpSecretFromUri, groupSetupKey, cleanAuthenticatorCode, enrolmentStage } from "../src/domain/authenticator-enrolment.ts";

test("setup key is read from the otpauth URI", () => {
  assert.equal(totpSecretFromUri("otpauth://totp/Vardren:a%40b.test?secret=JBSWY3DPEHPK3PXP&issuer=Vardren"), "JBSWY3DPEHPK3PXP");
  assert.equal(totpSecretFromUri("https://example.test/?secret=ABC"), "");
  assert.equal(totpSecretFromUri("otpauth://totp/x"), "");
  assert.equal(totpSecretFromUri("not a uri"), "");
});
test("setup key is grouped for typing and codes are cleaned", () => {
  assert.equal(groupSetupKey("JBSWY3DPEHPK3PXP"), "JBSW Y3DP EHPK 3PXP");
  assert.equal(cleanAuthenticatorCode("123 456 789"), "123456");
  assert.equal(cleanAuthenticatorCode("ab1c2"), "12");
});
test("enrolment goes password, verify, backup codes and never skips verification", () => {
  assert.equal(enrolmentStage({ setupKey: "", backupCodesPending: false }), "password");
  assert.equal(enrolmentStage({ setupKey: "K", backupCodesPending: false }), "verify");
  assert.equal(enrolmentStage({ setupKey: "", backupCodesPending: true }), "backup-codes");
});
test("the sign-in step uses the guided enrolment, not the general account security panel", () => {
  const auth = readFileSync(new URL("../src/prototype/auth.tsx", import.meta.url), "utf8");
  const device = auth.slice(auth.indexOf('step === "device"'), auth.indexOf('step === "site"'));
  assert.match(device, /<AuthenticatorEnrolment/);
  assert.doesNotMatch(device, /AccountSecurity/);
});
test("enrolment screen needs a verified code before it continues, with visible guidance when the first button is off", () => {
  const src = readFileSync(new URL("../src/prototype/authenticator-enrolment.tsx", import.meta.url), "utf8");
  assert.match(src, /twoFactor\.verifyTotp/);
  assert.match(src, /Enter your password to continue/);
  assert.match(src, /disabled=\{!saved\}/);
});
