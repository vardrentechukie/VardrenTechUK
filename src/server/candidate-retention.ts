import "server-only";
import type { Db } from "./chat";
import { consentValid, poolUntilFor, retentionDecision, type Retention } from "@/domain/candidate-retention";

/**
 * Candidate retention. Erasing deletes the applicant record, its history (which cascades), its interviews and any offer that
 * was not accepted. Nothing identifying is kept: the audit entry carries only the record reference and the reason.
 * Hired candidates are never touched: the employee record has its own rules.
 */
export type ApplicantRow = { id: string; organization_id: string; reference: string; status: string; data: Record<string, unknown>; updated_at?: string };
const day = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);

export function retentionOf(row: ApplicantRow): Retention {
  const consentAt = day(row.data.talentPoolConsentAt);
  return {
    status: row.status, outcomeAt: day(row.data.outcomeAt), legalHold: row.data.legalHold === true,
    consentAt, consentEvidence: row.data.talentPoolConsentEvidence ? String(row.data.talentPoolConsentEvidence) : null,
    withdrawnAt: day(row.data.talentPoolWithdrawnAt), poolUntil: consentAt ? poolUntilFor(consentAt) : null,
  };
}

/** Deletes one candidate and what hangs off them. Refuses anyone hired or under legal hold. */
export async function eraseCandidate(db: unknown, row: ApplicantRow, reason: string, actorId: string | null) {
  const loose = db as Db;
  if (row.status === "hired") throw Object.assign(new Error("A hired candidate has an employee record. Use the employee leaving process instead."), { status: 409 });
  if (row.data.legalHold === true) throw Object.assign(new Error("This candidate is under legal hold. Lift the hold before erasing."), { status: 409 });
  const org = row.organization_id;
  const interviews = await loose.from("suite_records").delete().eq("organization_id", org).eq("collection", "interviews").eq("data->>applicant", row.reference).select("id");
  const offers = await loose.from("suite_records").delete().eq("organization_id", org).eq("collection", "offers").eq("data->>applicant", row.reference).neq("status", "accepted").select("id");
  const { error } = await loose.from("suite_records").delete().eq("organization_id", org).eq("id", row.id);
  if (error) throw new Error("The candidate record could not be erased.");
  await loose.from("audit_events").insert({ organization_id: org, actor_id: actorId, action: `Candidate record erased: ${reason}`, record_type: "suite:applicants", record_id: row.reference });
  return { interviews: Array.isArray(interviews.data) ? interviews.data.length : 0, offers: Array.isArray(offers.data) ? offers.data.length : 0 };
}

/** The job: erase what is due and move people without valid consent out of the talent pool. Safe to run repeatedly. */
export async function sweepCandidateRetention(db: unknown, organizationId?: string) {
  const loose = db as Db;
  const today = new Date().toISOString().slice(0, 10);
  let query = loose.from("suite_records").select("id, organization_id, reference, status, version, data, updated_at").eq("collection", "applicants").in("status", ["rejected", "talent-pool"]).limit(5000);
  if (organizationId) query = query.eq("organization_id", organizationId);
  const { data, error } = await query;
  if (error) throw new Error("Candidates could not be loaded.");
  let erased = 0, left = 0, failed = 0;
  for (const row of (data ?? []) as (ApplicantRow & { version: number })[]) {
    const decision = retentionDecision(retentionOf(row), today);
    try {
      if (decision.action === "erase") { await eraseCandidate(db, row, "retention period ended", null); erased += 1; }
      else if (decision.action === "leave-pool") {
        const { data: moved } = await loose.from("suite_records").update({ status: "rejected", version: row.version + 1, updated_at: new Date().toISOString() }).eq("organization_id", row.organization_id).eq("id", row.id).eq("version", row.version).select("id");
        if (Array.isArray(moved) && moved.length) {
          await loose.from("audit_events").insert({ organization_id: row.organization_id, actor_id: null, action: "Candidate left the talent pool: consent withdrawn or expired", record_type: "suite:applicants", record_id: row.reference });
          left += 1;
        }
      }
    } catch (failure) { failed += 1; console.error("Candidate retention failed for one record", failure instanceof Error ? failure.message : "Unknown error"); }
  }
  return { erased, left, failed };
}

/** What HR sees: who is due for erasure and when, with names left out of anything that is logged. */
export function dueList(rows: ApplicantRow[], today: string) {
  return rows.map((row) => { const retention = retentionOf(row); const decision = retentionDecision(retention, today); return { id: row.id, reference: row.reference, name: `${row.data.firstName ?? ""} ${row.data.lastName ?? ""}`.trim(), status: row.status, dueOn: decision.dueOn, action: decision.action, reason: decision.reason, legalHold: retention.legalHold, consentValid: consentValid(retention, today) }; })
    .filter((item) => item.status === "rejected" || item.status === "talent-pool")
    .sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"));
}
