import test from "node:test";
import assert from "node:assert/strict";
import { renderTemplate, templates, escapeHtml } from "../src/server/email-templates.ts";
import { samples } from "../src/server/email-samples.ts";

const brand = { organizationName: "Acme Security", origin: "https://app.vardren.example" };

test("every template has sample data and renders a branded email", () => {
  assert.deepEqual(Object.keys(samples).sort(), Object.keys(templates).sort());
  for (const id of Object.keys(templates)) {
    const mail = renderTemplate(id, samples[id], brand);
    assert.ok(mail.subject.length > 5 && mail.subject.length < 90, `${id}: subject length`);
    assert.ok(mail.html.includes("https://app.vardren.example/brand/vardren-email-logo.png"), `${id}: logo`);
    assert.ok(mail.html.includes("Acme Security"), `${id}: organisation name`);
    assert.ok(mail.html.includes("Security. Connected."), `${id}: footer`);
    assert.ok(mail.text.length > 40 && !/[<>]/.test(mail.text.replace(/\b[a-z]+@[a-z.]+/g, "")), `${id}: plain text`);
    assert.ok(!/\bundefined\b|\bnull\b|NaN/.test(mail.html), `${id}: no undefined values`);
  }
});

test("templates escape everything they are given", () => {
  const evil = '<img src=x onerror=alert(1)>"&';
  const mail = renderTemplate("invitation", { name: evil, inviter: evil, role: evil, url: "javascript:alert(1)", expires: Date.now() }, { organizationName: evil, origin: null });
  assert.ok(!mail.html.includes("<img src=x"), "markup is escaped");
  assert.ok(!mail.html.includes("javascript:"), "script links are refused");
  assert.equal(escapeHtml(`<a href="x">'&</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&lt;/a&gt;");
});

test("without a public address the email falls back to a text wordmark", () => {
  const mail = renderTemplate("accountReady", samples.accountReady, { organizationName: "Acme", origin: null });
  assert.ok(!mail.html.includes("<img") && mail.html.includes(">Vardren<"));
});

test("emails do not carry record content", () => {
  for (const id of ["incidentEscalation", "statementReview", "payslipReady", "leaveDecision"]) {
    const mail = renderTemplate(id, samples[id], brand);
    assert.ok(!/salary|£\d|diagnos|description of/i.test(mail.html), `${id}: no sensitive content`);
  }
});
