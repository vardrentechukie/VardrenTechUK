import "server-only";
import type { Db } from "./chat";
import { notifyUsers } from "./notifications";
import { nextReminderAction, reminderReference, reminderRules } from "@/domain/policy-reminders";
import { acknowledges } from "@/domain/policy-ack";

/**
 * The reminder job. It runs on the persistent server (hourly) and through /api/cron/policy-reminders as a backup.
 * State lives on one "policy-reminders" record per person per policy version, with a fixed reference, so a restart or two
 * servers running at once cannot send a reminder twice. Reminders say that a policy needs reading, never anything else.
 */
type Row = { id: string; reference: string; version: number; data: Record<string, unknown>; employee_id?: string | null; updated_at?: string; organization_id: string };
const nowIso = () => new Date().toISOString();
const rows = async (query: PromiseLike<{ data: unknown; error: { message?: string } | null }>) => { const { data, error } = await query; if (error) throw new Error(error.message ?? "query failed"); return (data ?? []) as Row[]; };

export async function sweepPolicyReminders(db: unknown, organizationId?: string) {
  const loose = db as Db;
  const now = nowIso(), today = now.slice(0, 10);
  let policiesQuery = loose.from("suite_records").select("id, reference, version, data, updated_at, organization_id").eq("collection", "policies").eq("status", "published").limit(2000);
  if (organizationId) policiesQuery = policiesQuery.eq("organization_id", organizationId);
  const policies = (await rows(policiesQuery)).filter((row) => row.data.acknowledge === true);
  const byOrg = new Map<string, Row[]>();
  for (const policy of policies) byOrg.set(policy.organization_id, [...(byOrg.get(policy.organization_id) ?? []), policy]);
  let reminded = 0, escalated = 0;
  for (const [org, orgPolicies] of byOrg) {
    try {
      const [staff, acks, states, leave] = await Promise.all([
        rows(loose.from("employees").select("id, employee_number, user_id, line_manager_id, status").eq("organization_id", org).eq("status", "active").not("user_id", "is", null).limit(20000)),
        rows(loose.from("suite_records").select("employee_id, data").eq("organization_id", org).eq("collection", "policy-acknowledgements").limit(50000)),
        rows(loose.from("suite_records").select("id, reference, version, data, employee_id").eq("organization_id", org).eq("collection", "policy-reminders").limit(50000)),
        rows(loose.from("suite_records").select("employee_id, data").eq("organization_id", org).eq("collection", "leave-requests").eq("status", "approved").lte("data->>startDate", today).gte("data->>endDate", today).limit(20000)),
      ]) as unknown as [(Row & { employee_number: string; user_id: string; line_manager_id: string | null })[], Row[], Row[], Row[]];
      const onLeave = new Set(leave.map((row) => row.employee_id));
      const stateByRef = new Map(states.map((row) => [row.reference, row]));
      const userOf = new Map(staff.map((person) => [person.id, person.user_id]));
      for (const policy of orgPolicies) {
        const lite = { id: policy.id, reference: policy.reference, title: String(policy.data.title ?? ""), version: String(policy.data.version ?? "") };
        const rules = reminderRules(policy.data);
        const done = new Set(acks.filter((a) => a.employee_id && acknowledges({ employeeId: a.employee_id, policyReference: a.data.policyReference ? String(a.data.policyReference) : null, policy: String(a.data.policy ?? ""), version: String(a.data.version ?? "") }, lite)).map((a) => a.employee_id));
        for (const person of staff) {
          const ref = reminderReference(lite.reference, lite.version, person.employee_number);
          const state = stateByRef.get(ref);
          const sent = Number(state?.data.remindersSent ?? 0);
          const action = nextReminderAction({ issuedAt: policy.updated_at ?? now, now, rules, acknowledged: done.has(person.id), active: true, onApprovedLeave: onLeave.has(person.id), remindersSent: sent, lastReminderAt: state?.data.lastReminderAt ? String(state.data.lastReminderAt) : null, escalated: !!state?.data.escalatedAt });
          if (action === "none") continue;
          const data = { policy: lite.title, policyReference: lite.reference, version: lite.version, remindersSent: action === "remind" ? sent + 1 : sent, lastReminderAt: action === "remind" ? now : state?.data.lastReminderAt ?? null, escalatedAt: action === "escalate" ? now : null };
          // Claim first, notify second: a lost race means someone else is sending this one.
          let claimed = false;
          if (!state) {
            const { error } = await loose.from("suite_records").insert({ organization_id: org, collection: "policy-reminders", reference: ref, status: "reminding", sensitivity: "standard", employee_id: person.id, owner_id: null, created_by: null, version: 1, data, created_at: now, updated_at: now });
            claimed = !error;
          } else {
            const { data: updated } = await loose.from("suite_records").update({ data, status: action === "escalate" ? "escalated" : "reminding", version: state.version + 1, updated_at: now }).eq("organization_id", org).eq("id", state.id).eq("version", state.version).select("id");
            claimed = Array.isArray(updated) ? updated.length > 0 : !!updated;
          }
          if (!claimed) continue;
          if (action === "remind") {
            await notifyUsers(db, org, [person.user_id], { title: `Please read and acknowledge: ${lite.title}`, body: `Version ${lite.version} of this policy needs your acknowledgement. Open Policies to read it.`, reference: lite.reference });
            reminded += 1;
          } else {
            const manager = person.line_manager_id ? userOf.get(person.line_manager_id) : undefined;
            const fallback = manager ? [] : ((await rows(loose.from("organization_members").select("user_id").eq("organization_id", org).eq("role", "admin").eq("disabled", false).limit(20))) as unknown as { user_id: string }[]).map((m) => m.user_id);
            await notifyUsers(db, org, manager ? [manager] : fallback, { title: `Policy not yet acknowledged: ${lite.title}`, body: `A member of your team has not acknowledged version ${lite.version} after ${rules.max} reminders. Open Policy acknowledgements to see who.`, reference: lite.reference });
            escalated += 1;
          }
          await loose.from("audit_events").insert({ organization_id: org, actor_id: null, action: action === "remind" ? "Policy reminder sent" : "Policy reminder escalated to line manager", record_type: "suite:policy-reminders", record_id: ref });
        }
      }
    } catch (error) { console.error("Policy reminder sweep failed for one organisation", error instanceof Error ? error.message : "Unknown error"); }
  }
  return { reminded, escalated };
}
