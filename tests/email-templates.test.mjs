import test from "node:test";
import assert from "node:assert/strict";
import { renderTemplate, templates, escapeHtml } from "../src/server/email-templates.ts";
import { samples } from "../src/server/email-samples.ts";

const brand = { organizationName: "Acme Security", origin: "https://app.vardren.example", logoUrl: "/api/brand/asset?id=abc&org=acme", primary: "#0F766E" };

test("every template has sample data and renders a branded email", () => {
  assert.deepEqual(Object.keys(samples).sort(), Object.keys(templates).sort());
  for (const id of Object.keys(templates)) {
    const mail = renderTemplate(id, samples[id], brand);
    assert.ok(mail.subject.length > 5 && mail.subject.length < 90, `${id}: subject length`);
    assert.ok(mail.html.includes("https://app.vardren.example/api/brand/asset?id=abc&amp;org=acme"), `${id}: company logo at the top`);
    const [top, bottom] = [mail.html.indexOf("api/brand/asset"), mail.html.lastIndexOf("brand/vardren-email-logo.png")];
    assert.ok(top > 0 && bottom > top, `${id}: Vardren logo comes after the company logo`);
    assert.ok(/Powered by<br>/.test(mail.html), `${id}: powered by line`);
    assert.ok(mail.html.includes("Acme Security"), `${id}: organisation name`);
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

test("without a public address the email falls back to the company name in text", () => {
  const mail = renderTemplate("accountReady", samples.accountReady, { organizationName: "Acme", origin: null });
  assert.ok(!mail.html.includes("<img") && mail.html.includes(">Acme<") && mail.html.includes("<strong"));
});

test("the company's colour is used but status colours are fixed", () => {
  const plain = renderTemplate("accountReady", samples.accountReady, brand);
  assert.ok(plain.html.includes("#12805C"), "success keeps its own colour");
  const neutral = renderTemplate("leaveRequested", samples.leaveRequested, brand);
  assert.ok(neutral.html.includes("#0F766E"), "default tone uses the company colour");
  const critical = renderTemplate("incidentEscalation", samples.incidentEscalation, brand);
  assert.ok(critical.html.includes("#C0262D") && !critical.html.includes("#0F766E\"") , "critical stays red");
});

test("Powered by Vardren can be removed only when the plan allows it, and Vardren's own mail uses Vardren's logo", () => {
  const removed = renderTemplate("accountReady", samples.accountReady, { ...brand, poweredBy: false });
  assert.ok(!removed.html.includes("Powered by") && !removed.html.includes("vardren-email-logo"));
  const own = renderTemplate("demoRequestReceived", samples.demoRequestReceived, { organizationName: "Vardren", origin: "https://app.vardren.example", platform: true });
  assert.ok(own.html.includes("vardren-email-logo") && !own.html.includes("Powered by<br>"));
});

test("emails do not carry record content", () => {
  for (const id of ["incidentEscalation", "statementReview", "payslipReady", "leaveDecision"]) {
    const mail = renderTemplate(id, samples[id], brand);
    assert.ok(!/salary|£\d|diagnos|description of/i.test(mail.html), `${id}: no sensitive content`);
  }
});
