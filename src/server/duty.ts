import "server-only";
import { z } from "zod";
import { can, type Context } from "./context";
import { HttpError } from "./auth-session";
import { dbOf, type Db } from "./chat";
import { insertRecord, isDraft, loadRow, myEmployee, patchRecord, recordPayload, type RecordRow } from "./suite";
import { notifyLeads } from "./notifications";
import { bookOnProblem, dutyOrder, dutyStatus, localDate, type DutyStatus } from "@/domain/duty";

/**
 * The live side of the roster: officers book on to a shift, make check calls and book off; control watches it all on one board
 * and is alerted when a book-on or check call is more than 15 minutes overdue. Everything lives on the shift's attendance record.
 */

const uuid = z.uuid();
const nowIso = () => new Date().toISOString();
const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
type CheckCall = { at: string; by: "officer" | "control"; note?: string | null };

/** Published shifts with someone or no one on them, dated yesterday to tomorrow, plus each one's attendance record. */
async function liveShifts(db: Db, organizationId: string | null, today: string) {
  let shifts = db.from("suite_records").select("*").eq("collection", "shifts").in("status", ["open", "assigned", "confirmed", "completed"]).gte("data->>date", addDays(today, -1)).lte("data->>date", addDays(today, 1)).limit(5000);
  if (organizationId) shifts = shifts.eq("organization_id", organizationId);
  const { data, error } = await shifts;
  if (error) throw new Error(`Shifts could not be loaded: ${error.message ?? "unknown error"}`);
  const rows = ((data ?? []) as RecordRow[]).filter((row) => !isDraft(row.data));
  const ids = rows.map((row) => row.id);
  const attendance = new Map<string, RecordRow>();
  for (let index = 0; index < ids.length; index += 200) {
    let query = db.from("suite_records").select("*").eq("collection", "attendance").in("data->>shiftId", ids.slice(index, index + 200)).limit(5000);
    if (organizationId) query = query.eq("organization_id", organizationId);
    const { data: found } = await query;
    for (const row of (found ?? []) as RecordRow[]) attendance.set(String(row.data.shiftId), row);
  }
  return { rows, attendance };
}

const statusOf = (shift: RecordRow, attendance: RecordRow | undefined, now: number) => dutyStatus({
  date: String(shift.data.date), start: String(shift.data.start), end: String(shift.data.end), employeeId: shift.employee_id,
  checkCallMinutes: shift.data.checkCallMinutes ? Number(shift.data.checkCallMinutes) : null,
  attendance: attendance ? { clockIn: attendance.data.clockIn as string | undefined, clockOut: attendance.data.clockOut as string | undefined, checkCalls: (attendance.data.checkCalls as CheckCall[] | undefined) ?? [] } : null,
}, now);

// ------------------------------------------------------------------ alerts
/**
 * Raises one escalation in Command, and notifies supervisors and controllers, for each book-on or check call overdue past the grace period.
 * Each missed call alerts once. Runs every minute on the server and whenever the duty board is opened.
 */
export async function sweepDuty(db: unknown, organizationId?: string) {
  const loose = db as Db;
  const now = Date.now();
  const { rows, attendance } = await liveShifts(loose, organizationId ?? null, localDate(now));
  let alerted = 0;
  for (const shift of rows) {
    if (!shift.employee_id || shift.status === "completed") continue;
    const record = attendance.get(shift.id);
    const status = statusOf(shift, record, now);
    if (!status.alert || !status.dueAt) continue;
    const key = `${status.state === "check-late" ? "check" : "bookon"}:${status.dueAt}`;
    if (shift.data.alertKey === key) continue;
    // Claim the alert on the shift first, so two sweeps never raise it twice.
    const { data: claimed } = await loose.from("suite_records").update({ data: { ...shift.data, alertKey: key }, version: shift.version + 1, updated_at: nowIso() }).eq("organization_id", shift.organization_id).eq("id", shift.id).eq("version", shift.version).select("id").maybeSingle();
    if (!claimed) continue;
    const { data: person } = await loose.from("employees").select("first_name, last_name").eq("organization_id", shift.organization_id).eq("id", shift.employee_id).maybeSingle();
    const { data: site } = shift.site_id ? await loose.from("sites").select("name").eq("organization_id", shift.organization_id).eq("id", shift.site_id).maybeSingle() : { data: null };
    const who = person ? `${(person as { first_name: string }).first_name} ${(person as { last_name: string }).last_name}` : "An officer";
    const where = [(site as { name?: string } | null)?.name, shift.data.post].filter(Boolean).join(", ");
    const what = status.state === "check-late" ? "Missed check call" : status.state === "missed" ? "Shift missed: never booked on" : "Missed book-on";
    const summary = `${what}: ${who}${where ? ` at ${where}` : ""} (${shift.data.start}–${shift.data.end})`;
    const { data: reference } = await loose.rpc("suite_next_reference", { p_organization_id: shift.organization_id, p_collection: "escalations", p_prefix: "ESC" });
    const { data: escalation } = await loose.from("suite_records").insert({ organization_id: shift.organization_id, collection: "escalations", reference, status: "raised", sensitivity: "standard", employee_id: null, site_id: shift.site_id, owner_id: null, created_by: null, data: { summary, level: "Supervisor", detail: `${status.lateMinutes} minutes overdue. Shift ${shift.reference}. Check on the officer's welfare and record the outcome on the Today board.`, shiftId: shift.id } }).select("id, version, status, data").single();
    if (escalation) await loose.from("suite_record_history").insert({ organization_id: shift.organization_id, record_id: (escalation as { id: string }).id, version: 1, status: "raised", data: (escalation as { data: unknown }).data, changed_by: null, note: "Raised automatically" });
    await loose.from("audit_events").insert({ organization_id: shift.organization_id, actor_id: null, action: what, record_type: "suite:shifts", record_id: shift.reference });
    await notifyLeads(db, shift.organization_id, { title: summary, reference: String(reference ?? shift.reference), urgent: true });
    alerted += 1;
  }
  return alerted;
}

// ------------------------------------------------------------------ the board
const canWatch = (ctx: Context) => can(ctx, "workforce.read") || can(ctx, "workforce.manage") || can(ctx, "command") || can(ctx, "ops.supervise");
const canAct = (ctx: Context) => can(ctx, "workforce.manage") || can(ctx, "command");

async function board(ctx: Context) {
  if (!canWatch(ctx)) throw new HttpError(403, "Your account does not have permission to see who is on duty.");
  await sweepDuty(ctx.db, ctx.organization.id).catch(() => 0);
  const now = Date.now();
  const today = localDate(now);
  const { rows, attendance } = await liveShifts(dbOf(ctx), ctx.organization.id, today);
  const sites = new Map(ctx.sites.map((site: { id: string; name: string }) => [site.id, site.name]));
  const people = new Map<string, { name: string; phone: string | null }>();
  const ids = [...new Set(rows.map((row) => row.employee_id).filter((id): id is string => !!id))];
  if (ids.length) { const { data } = await dbOf(ctx).from("employees").select("id, first_name, last_name, phone").eq("organization_id", ctx.organization.id).in("id", ids); for (const person of (data ?? []) as { id: string; first_name: string; last_name: string; phone: string | null }[]) people.set(person.id, { name: `${person.first_name} ${person.last_name}`, phone: person.phone }); }
  const dayStart = Date.parse(`${today}T00:00:00Z`) - 3 * 3_600_000, dayEnd = Date.parse(`${today}T23:59:59Z`) + 3_600_000;
  const out = rows.flatMap((shift) => {
    if (shift.site_id && ctx.officer.role !== "admin" && !sites.has(shift.site_id)) return [];
    const record = attendance.get(shift.id);
    const status: DutyStatus = statusOf(shift, record, now);
    // Today's board: anything running now, starting later today, or that ended in the last few hours.
    if (status.end < now - 4 * 3_600_000 || status.start > dayEnd || status.end < dayStart) return [];
    const person = shift.employee_id ? people.get(shift.employee_id) : undefined;
    return [{
      shiftId: shift.id, reference: shift.reference, version: shift.version, date: String(shift.data.date), start: String(shift.data.start), end: String(shift.data.end), post: shift.data.post ? String(shift.data.post) : null,
      siteId: shift.site_id, siteName: shift.site_id ? sites.get(shift.site_id) ?? null : null, employeeId: shift.employee_id, name: person?.name ?? null, phone: person?.phone ?? null,
      accepted: shift.status === "confirmed" || shift.status === "completed", checkCallMinutes: shift.data.checkCallMinutes ? Number(shift.data.checkCallMinutes) : null,
      bookedOnAt: record?.data.clockIn ? String(record.data.clockIn) : null, bookedOffAt: record?.data.clockOut ? String(record.data.clockOut) : null,
      checkCalls: ((record?.data.checkCalls as CheckCall[] | undefined) ?? []).slice(-5), alerted: !!shift.data.alertKey && String(shift.data.alertKey).endsWith(`:${status.dueAt}`),
      state: status.state, dueAt: status.dueAt, lateMinutes: status.lateMinutes, alert: status.alert, startsAt: status.start, endsAt: status.end,
    }];
  }).sort((a, b) => dutyOrder[a.state] - dutyOrder[b.state] || a.startsAt - b.startsAt);
  return { now, today, canAct: canAct(ctx), canManage: can(ctx, "workforce.manage"), rows: out };
}

/** Control records a book-on, check call or book-off for an officer, for example after a phone call. A note is required. */
const takeInput = z.object({ shiftId: uuid, kind: z.enum(["on", "check", "off"]), note: z.string().trim().min(3, "Say how this was confirmed, for example a phone call.").max(500) });
async function take(ctx: Context, raw: unknown) {
  const input = takeInput.parse(raw);
  if (!canAct(ctx)) throw new HttpError(403, "Your account does not have permission to record calls for officers.");
  const shift = await loadRow(ctx, input.shiftId);
  if (shift.collection !== "shifts" || !shift.employee_id || isDraft(shift.data)) throw new HttpError(404, "Not found.");
  const { data: found } = await dbOf(ctx).from("suite_records").select("*").eq("organization_id", ctx.organization.id).eq("collection", "attendance").eq("data->>shiftId", shift.id).limit(1);
  const record = ((found ?? []) as RecordRow[])[0];
  const at = nowIso();
  const by = `Recorded by control: ${input.note}`;
  if (input.kind === "on") {
    if (record) throw new HttpError(409, "This officer is already booked on.");
    const row = await insertRecord(ctx, "attendance", { employeeId: shift.employee_id, siteId: shift.site_id, data: { date: at.slice(0, 10), clockIn: at, breakMinutes: 0, method: "Supervisor", shiftRef: shift.reference, shiftId: shift.id, notes: by }, note: "Booked on by control" });
    return recordPayload(row);
  }
  if (!record || record.status !== "clocked-in") throw new HttpError(409, "This officer is not booked on.");
  if (input.kind === "check") return recordPayload(await patchRecord(ctx, record, { data: { ...record.data, checkCalls: [...((record.data.checkCalls as CheckCall[] | undefined) ?? []), { at, by: "control", note: input.note }] }, note: "Check call taken by control" }));
  return recordPayload(await patchRecord(ctx, record, { status: "completed", data: { ...record.data, clockOut: at, notes: [record.data.notes, by].filter(Boolean).join("\n") }, note: "Booked off by control" }));
}

// ------------------------------------------------------------------ the officer's side
/** The officer's shifts they can book on to now, and the state of the one they are on. */
export async function myDuty(ctx: Context) {
  const me = await myEmployee(ctx);
  if (!me) return { shifts: [], current: null };
  const now = Date.now();
  const today = localDate(now);
  const { data } = await dbOf(ctx).from("suite_records").select("*").eq("organization_id", ctx.organization.id).eq("collection", "shifts").eq("employee_id", me.id).in("status", ["assigned", "confirmed"]).gte("data->>date", addDays(today, -1)).lte("data->>date", addDays(today, 1)).limit(20);
  const shifts = ((data ?? []) as RecordRow[]).filter((row) => !isDraft(row.data));
  const { data: open } = await dbOf(ctx).from("suite_records").select("*").eq("organization_id", ctx.organization.id).eq("collection", "attendance").eq("employee_id", me.id).eq("status", "clocked-in").limit(1);
  const record = ((open ?? []) as RecordRow[])[0];
  const site = (id: string | null) => ctx.sites.find((entry: { id: string; name: string }) => entry.id === id)?.name ?? null;
  const shape = (row: RecordRow) => ({ id: row.id, reference: row.reference, date: String(row.data.date), start: String(row.data.start), end: String(row.data.end), post: row.data.post ? String(row.data.post) : null, siteName: site(row.site_id), checkCallMinutes: row.data.checkCallMinutes ? Number(row.data.checkCallMinutes) : null });
  const current = record?.data.shiftId ? shifts.find((row) => row.id === record.data.shiftId) : undefined;
  return {
    shifts: shifts.filter((row) => !record && !bookOnProblem({ date: String(row.data.date), start: String(row.data.start), end: String(row.data.end) }, now)).map(shape),
    current: current ? { ...shape(current), ...(({ state, dueAt, lateMinutes }) => ({ state, dueAt, lateMinutes }))(statusOf(current, record, now)), bookedOnAt: String(record.data.clockIn), checkCalls: ((record.data.checkCalls as CheckCall[] | undefined) ?? []).length } : null,
  };
}

/** Book on to one of the officer's own published shifts. Booking on also accepts the shift. */
export async function bookOnShift(ctx: Context, meId: string, shiftId: string) {
  const shift = await loadRow(ctx, shiftId);
  if (shift.collection !== "shifts" || shift.employee_id !== meId || isDraft(shift.data) || !["assigned", "confirmed"].includes(shift.status)) throw new HttpError(404, "That shift is not one of yours.");
  const problem = bookOnProblem({ date: String(shift.data.date), start: String(shift.data.start), end: String(shift.data.end) }, Date.now());
  if (problem) throw new HttpError(409, problem);
  const { data: already } = await dbOf(ctx).from("suite_records").select("id").eq("organization_id", ctx.organization.id).eq("collection", "attendance").eq("data->>shiftId", shift.id).limit(1);
  if (already?.length) throw new HttpError(409, "You have already booked on to this shift.");
  if (shift.status === "assigned") await patchRecord(ctx, shift, { status: "confirmed", note: "Accepted by booking on" });
  return shift;
}

async function checkCall(ctx: Context, raw: unknown) {
  const input = z.object({ note: z.string().trim().max(300).optional() }).parse(raw ?? {});
  const me = await myEmployee(ctx);
  if (!me) throw new HttpError(409, "Your account is not linked to an employee record.");
  const { data } = await dbOf(ctx).from("suite_records").select("*").eq("organization_id", ctx.organization.id).eq("collection", "attendance").eq("employee_id", me.id).eq("status", "clocked-in").limit(1);
  const record = ((data ?? []) as RecordRow[])[0];
  if (!record) throw new HttpError(409, "You are not booked on.");
  const next = await patchRecord(ctx, record, { data: { ...record.data, checkCalls: [...((record.data.checkCalls as CheckCall[] | undefined) ?? []), { at: nowIso(), by: "officer", note: input.note || null }] }, note: "Check call" });
  return recordPayload(next);
}

/** Returns undefined for actions this module does not handle. */
export async function dutyAction(ctx: Context, action: string, input: unknown): Promise<unknown> {
  switch (action) {
    case "duty.board": return board(ctx);
    case "duty.take": return take(ctx, input);
    case "duty.mine": return myDuty(ctx);
    case "duty.checkCall": return checkCall(ctx, input);
    default: return undefined;
  }
}
