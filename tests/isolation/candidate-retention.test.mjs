import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fakeDb } from "../support/fake-db.mjs";

const { sweepCandidateRetention, eraseCandidate } = await import("../../src/server/candidate-retention.ts");
const A = randomUUID(), B = randomUUID();
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const applicant = (org, ref, status, data = {}) => ({ id: randomUUID(), organization_id: org, collection: "applicants", reference: ref, status, version: 1, data: { firstName: "Alex", lastName: "Jones", email: "a@example.invalid", ...data } });
const child = (org, collection, ref, status = "scheduled") => ({ id: randomUUID(), organization_id: org, collection, reference: `${collection}-${ref}`, status, version: 1, data: { applicant: ref, notes: "private" } });
const rows = (db) => db.store.tables.suite_records;
const has = (db, ref) => rows(db).some((r) => r.reference === ref);

function world() {
  const db = fakeDb({ audit_events: [], suite_records: [
    applicant(A, "APP-1", "rejected", { outcomeAt: daysAgo(200) }),            // past 6 months: erased
    applicant(A, "APP-2", "rejected", { outcomeAt: daysAgo(30) }),             // within 6 months: kept
    applicant(A, "APP-3", "rejected", { outcomeAt: daysAgo(400), legalHold: true }), // held
    applicant(A, "APP-4", "hired", { outcomeAt: daysAgo(400) }),               // hired: never
    applicant(A, "APP-5", "talent-pool", { outcomeAt: daysAgo(400), talentPoolConsentAt: daysAgo(100), talentPoolConsentEvidence: "Written (email or form)" }), // consent current
    applicant(A, "APP-6", "talent-pool", { outcomeAt: daysAgo(60), talentPoolConsentAt: daysAgo(100), talentPoolConsentEvidence: "Written (email or form)", talentPoolWithdrawnAt: daysAgo(10) }), // withdrawn, recent outcome
    applicant(A, "APP-7", "talent-pool", { outcomeAt: daysAgo(60) }),          // pool without any consent
    applicant(B, "APP-1", "rejected", { outcomeAt: daysAgo(200) }),            // other company, same reference
    child(A, "interviews", "APP-1", "held"), child(A, "offers", "APP-1", "declined"), child(A, "interviews", "APP-2"), child(B, "interviews", "APP-1"),
  ] });
  return db;
}

test("the job erases only what is due, with its interviews and offers, and only in the company it ran for", async () => {
  const db = world();
  const result = await sweepCandidateRetention(db, A);
  assert.deepEqual(result, { erased: 1, left: 2, failed: 0 });
  assert.ok(!rows(db).some((r) => r.organization_id === A && r.reference === "APP-1"));
  assert.ok(!rows(db).some((r) => r.organization_id === A && r.data?.applicant === "APP-1"), "its interviews and offers went too");
  assert.ok(rows(db).some((r) => r.organization_id === B && r.reference === "APP-1"), "company B untouched");
  assert.ok(rows(db).some((r) => r.organization_id === B && r.data?.applicant === "APP-1"));
  for (const ref of ["APP-2", "APP-3", "APP-4", "APP-5"]) assert.ok(rows(db).some((r) => r.organization_id === A && r.reference === ref), `${ref} kept`);
  assert.ok(rows(db).some((r) => r.data?.applicant === "APP-2"), "kept candidates keep their interviews");
});

test("people without valid consent leave the pool, and consent that is current stays", async () => {
  const db = world();
  await sweepCandidateRetention(db, A);
  const status = (ref) => rows(db).find((r) => r.organization_id === A && r.reference === ref).status;
  assert.equal(status("APP-5"), "talent-pool");
  assert.equal(status("APP-6"), "rejected");
  assert.equal(status("APP-7"), "rejected");
});

test("running it again changes nothing and the audit log carries no personal details", async () => {
  const db = world();
  await sweepCandidateRetention(db);
  const again = await sweepCandidateRetention(db);
  assert.deepEqual(again, { erased: 0, left: 0, failed: 0 });
  const text = JSON.stringify(db.store.tables.audit_events);
  assert.ok(!/Alex|Jones|example\.invalid|private/.test(text));
  assert.ok(db.store.tables.audit_events.every((e) => e.record_type === "suite:applicants"));
});

test("erasure on request refuses a hired candidate and a legal hold, and an erased record is gone", async () => {
  const db = world();
  const find = (ref) => rows(db).find((r) => r.organization_id === A && r.reference === ref);
  await assert.rejects(eraseCandidate(db, find("APP-4"), "request", randomUUID()), /employee record/);
  await assert.rejects(eraseCandidate(db, find("APP-3"), "request", randomUUID()), /legal hold/);
  const actor = randomUUID();
  const done = await eraseCandidate(db, find("APP-2"), "candidate asked for erasure", actor);
  assert.equal(done.interviews, 1);
  assert.ok(!has(db, "APP-2") || rows(db).every((r) => !(r.organization_id === A && r.reference === "APP-2")));
  assert.ok(db.store.tables.audit_events.some((e) => e.actor_id === actor && /candidate asked for erasure/.test(e.action)));
});
