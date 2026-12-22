import "server-only";
import { database } from "@/server/database";
import type { Db } from "@/server/chat";
import { sanitiseDetail, type SecurityEventInput } from "@/lib/identity/security-events";

/**
 * Appends to the tamper-evident security history. A failure to record is logged (without the detail) and never blocks sign-in,
 * but a refused credential-like key throws, so a coding mistake cannot silently store a secret.
 */
export async function recordSecurityEvent(event: SecurityEventInput) {
  const detail = sanitiseDetail(event.detail);
  const { error } = await (database() as unknown as Db).from("security_events").insert({
    event_type: event.type, outcome: event.outcome, actor_user_id: event.actorUserId ?? null, subject_user_id: event.subjectUserId ?? null,
    organization_id: event.organizationId ?? null, request_id: event.requestId ?? null, detail,
  });
  if (error) console.error(`[security-events] ${event.type} could not be recorded: ${error.message}`);
}
