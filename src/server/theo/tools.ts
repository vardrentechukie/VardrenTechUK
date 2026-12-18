import { createHash } from "node:crypto";
import { z } from "zod";
import { canonicalJson, cleanText, shortName } from "@/domain/theo/sanitise";
import { COMPETENCIES, validateQuestions } from "@/domain/interview-plan";

/**
 * Theo's tool registry. Theo never touches the database: every tool calls an existing Vardren action through `run`, which in
 * production is suiteAction with the signed-in person's own context, so the same permissions, company scoping and site rules apply.
 * A tool is also hidden from the model, and refused here, unless the person holds one of its capabilities.
 *
 * "read" tools return shaped, minimised data. "propose" tools change nothing: they record a proposal for the person to approve.
 * There is deliberately no tool that approves or executes a proposal, and none for HR cases, vetting, medical, intelligence or pay awards.
 */
export type Runner = (action: string, input: unknown) => Promise<unknown>;
export type Proposal = { tool: string; args: Record<string, unknown>; summary: string; preview: Record<string, unknown> };
export type ToolEnv = {
  capabilities: readonly string[];
  run: Runner;
  /** Records a proposal and returns its id. Provided by the engine; the model cannot reach it except through a propose tool. */
  propose: (proposal: Proposal) => Promise<{ id: string; expiresAt: string }>;
};

type Spec<S extends z.ZodType> = { name: string; description: string; kind: "read" | "propose"; anyOf: readonly string[]; schema: S; execute: (env: ToolEnv, args: z.infer<S>) => Promise<unknown> };
const tool = <S extends z.ZodType>(spec: Spec<S>) => spec as unknown as Spec<z.ZodType>;

const uuid = z.uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date such as 2026-12-21.").refine((value) => !Number.isNaN(Date.parse(value)), "Not a real date.");
const obj = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const list = (value: unknown) => (Array.isArray(value) ? (value as unknown[]) : []);
const str = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

const manageRoster = ["workforce.manage"] as const;

const getRoster = tool({
  name: "get_roster",
  kind: "read",
  anyOf: ["workforce.read", "workforce.manage"],
  description: "Shifts for a date range (up to 14 days): who is rostered where, and which shifts are open. Dates are YYYY-MM-DD.",
  schema: z.object({ from: date, days: z.number().int().min(1).max(14).default(7), siteId: uuid.optional() }).strict(),
  async execute(env, args) {
    const raw = obj(await env.run("workforce.roster", { from: args.from, days: args.days, siteId: args.siteId }));
    const people = new Map(list(raw.employees).map((item) => [str(obj(item).id), shortName(str(obj(item).name))]));
    const sites = new Map(list(raw.sites).map((item) => [str(obj(item).id), cleanText(str(obj(item).name), 80)]));
    const shifts = list(raw.shifts).map((item) => {
      const s = obj(item);
      return { id: str(s.id), date: str(s.date), start: str(s.start), end: str(s.end), type: str(s.kind), site: sites.get(str(s.siteId)) ?? null, status: str(s.status), published: s.published === true, assignedTo: s.employeeId ? people.get(str(s.employeeId)) ?? "Unknown" : null, overtime: s.overtime === true, version: s.version };
    }).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const counts: Record<string, number> = {};
    for (const shift of shifts) counts[shift.status] = (counts[shift.status] ?? 0) + 1;
    const unavailable = list(raw.leave).map((item) => ({ person: people.get(str(obj(item).employeeId)) ?? "Unknown", from: str(obj(item).start), to: str(obj(item).end) }));
    return { from: raw.from, to: raw.to, shiftCount: shifts.length, countsByStatus: counts, openShifts: shifts.filter((shift) => shift.status === "open").length, unpublishedShifts: shifts.filter((shift) => !shift.published).length, shifts: shifts.slice(0, 200), approvedLeave: unavailable.slice(0, 100) };
  },
});

const findCover = tool({
  name: "find_cover",
  kind: "read",
  anyOf: manageRoster,
  description: "Who could work a given shift, best first, with the rule checks (rest, weekly hours, leave, overlaps, licences) already applied by Vardren. Use a shift id from get_roster.",
  schema: z.object({ shiftId: uuid }).strict(),
  async execute(env, args) {
    const rows = list(await env.run("workforce.candidates", { shiftId: args.shiftId })).map(obj);
    const usable = rows.filter((row) => row.state !== "blocked");
    return {
      eligible: usable.slice(0, 15).map((row) => ({ employeeId: str(row.employeeId), name: shortName(str(row.name)), jobTitle: row.jobTitle ? cleanText(str(row.jobTitle), 60) : null, checks: row.state === "ok" ? "all clear" : "warnings", warnings: list(row.reasons).map((reason) => cleanText(str(reason), 160)).slice(0, 4), alreadyAssigned: row.current === true })),
      eligibleCount: usable.length, blockedCount: rows.length - usable.length,
    };
  },
});

const findEmployee = tool({
  name: "find_employee",
  kind: "read",
  anyOf: ["hr.directory", "hr.manage", "workforce.read", "workforce.manage", "payroll.manage"],
  description: "Look up active staff by name, number or job title to get their employee id. Returns directory details only (no contact details).",
  schema: z.object({ query: z.string().trim().min(2).max(60) }).strict(),
  async execute(env, args) {
    const rows = list(await env.run("employees.list", { status: ["active"], q: args.query })).map(obj);
    return { matches: rows.slice(0, 20).map((row) => ({ employeeId: str(row.id), name: shortName(str(row.name)), employeeNumber: str(row.number), jobTitle: row.jobTitle ? cleanText(str(row.jobTitle), 60) : null })), totalMatches: rows.length };
  },
});

const labourCosts = tool({
  name: "get_labour_costs",
  kind: "read",
  anyOf: ["payroll.manage", "workforce.manage"],
  description: "Estimated labour hours and cost by site for a date range, from rostered shifts and entered pay rates. An estimate, not payroll.",
  schema: z.object({ from: date, to: date }).strict().refine((value) => value.to >= value.from && Date.parse(value.to) - Date.parse(value.from) <= 92 * 86_400_000, "The range must be at most 92 days and end after it starts."),
  async execute(env, args) {
    const raw = obj(await env.run("workforce.costs", args));
    return { from: raw.from, to: raw.to, bySite: list(raw.rows).map((row) => ({ site: cleanText(str(obj(row).siteName), 80), hours: obj(row).hours, estimatedCostGbp: obj(row).cost, hoursWithNoPayRate: obj(row).unratedHours })), note: cleanText(str(raw.note), 200) };
  },
});

const leaveBalance = tool({
  name: "get_leave_balance",
  kind: "read",
  anyOf: ["hr.manage", "workforce.manage"],
  description: "Annual leave hours for one employee this year: statutory-minimum indicator, approved, pending and remaining. Not a contractual entitlement.",
  schema: z.object({ employeeId: uuid }).strict(),
  async execute(env, args) {
    const raw = obj(await env.run("hr.leaveBalance", { employeeId: args.employeeId }));
    return { year: raw.year, statutoryMinimumHours: raw.entitlementHours, approvedHours: raw.approvedHours, pendingHours: raw.pendingHours, remainingHours: raw.remainingHours, note: cleanText(str(raw.note), 200) };
  },
});

const proposeAssignment = tool({
  name: "propose_shift_assignment",
  kind: "propose",
  anyOf: manageRoster,
  description: "Propose putting an employee on a shift, or taking the current person off it (employeeId null). Nothing changes until the person approves the proposal. Only proposes where Vardren's rule checks are all clear.",
  schema: z.object({ shiftId: uuid, employeeId: uuid.nullable() }).strict(),
  async execute(env, args) {
    const shift = obj(await env.run("suite.get", { id: args.shiftId }));
    if (shift.collection !== "shifts") return { error: "That is not a shift." };
    if (!["open", "assigned"].includes(str(shift.status))) return { error: "Only an open or assigned shift can be reassigned." };
    const data = obj(shift.data);
    let who = "no one (unassign)";
    if (args.employeeId) {
      const conflicts = list(await env.run("workforce.conflicts", { employeeId: args.employeeId, data, siteId: shift.site_id ?? null, shiftId: args.shiftId })).map(obj);
      if (conflicts.length) return { error: "Not proposed: Vardren's checks found problems. A manager can still decide this in the roster.", problems: conflicts.map((item) => cleanText(str(item.message), 160)).slice(0, 5) };
      const people = list(await env.run("employees.list", { status: ["active"] })).map(obj);
      const match = people.find((person) => str(person.id) === args.employeeId);
      if (!match) return { error: "That employee was not found among active staff." };
      who = shortName(str(match.name));
    }
    const when = `${str(data.date)} ${str(data.start)}–${str(data.end)}`;
    const proposal = await env.propose({ tool: "propose_shift_assignment", args: { ...args, shiftVersion: Number(shift.version) }, summary: args.employeeId ? `Assign ${who} to the shift on ${when}` : `Remove the current officer from the shift on ${when}`, preview: { shift: when, post: cleanText(str(data.post || data.role || ""), 80), assignTo: who, rulesChecked: true } });
    return { status: "awaiting_approval", proposalId: proposal.id, note: "This has NOT been done. The person must approve it on the card shown to them." };
  },
});

const proposePublish = tool({
  name: "propose_publish_roster",
  kind: "propose",
  anyOf: manageRoster,
  description: "Propose publishing the draft shifts in a date range (up to 14 days), which tells the assigned officers. Nothing is published until the person approves.",
  schema: z.object({ from: date, to: date, siteId: uuid.optional() }).strict().refine((value) => value.to >= value.from && Date.parse(value.to) - Date.parse(value.from) <= 13 * 86_400_000, "The range must be at most 14 days."),
  async execute(env, args) {
    const days = Math.round((Date.parse(args.to) - Date.parse(args.from)) / 86_400_000) + 1;
    const raw = obj(await env.run("workforce.roster", { from: args.from, days, siteId: args.siteId }));
    const drafts = list(raw.shifts).map(obj).filter((shift) => shift.published === false && shift.status !== "cancelled");
    if (!drafts.length) return { error: "There are no draft shifts in that range." };
    const proposal = await env.propose({ tool: "propose_publish_roster", args, summary: `Publish ${drafts.length} draft shift${drafts.length === 1 ? "" : "s"} from ${args.from} to ${args.to}`, preview: { draftShifts: drafts.length, assigned: drafts.filter((shift) => shift.employeeId).length, from: args.from, to: args.to } });
    return { status: "awaiting_approval", proposalId: proposal.id, note: "This has NOT been done. The person must approve it on the card shown to them." };
  },
});

const findVacancy = tool({
  name: "find_vacancy",
  kind: "read",
  anyOf: ["recruitment"],
  description: "List the company's vacancies (title, department, employment type, requirements) so you can draft interview questions for one. Returns the vacancy only: never any candidate or applicant.",
  schema: z.object({ query: z.string().trim().max(60).optional() }).strict(),
  async execute(env, args) {
    const raw = obj(await env.run("suite.list", { collection: "vacancies", status: ["draft", "pending-approval", "approved", "published"], q: args.query, limit: 15 }));
    return {
      vacancies: list(raw.rows).map(obj).map((row) => { const d = obj(row.data); return { vacancyId: str(row.id), reference: str(row.reference), title: cleanText(str(d.title), 100), department: d.department ? cleanText(str(d.department), 80) : null, employmentType: cleanText(str(d.employmentType), 30), description: cleanText(str(d.description), 600), requirements: cleanText(str(d.requirements), 600) }; }),
    };
  },
});

const proposeQuestions = tool({
  name: "propose_interview_questions",
  kind: "propose",
  anyOf: ["recruitment"],
  description: `Propose a draft set of 3 to 12 interview questions for one vacancy (use vacancyId from find_vacancy). Each question has a competency (one of: ${COMPETENCIES.join("; ")}), the question, and lookFor: what a good answer shows. Questions must be about the job only and be the same for every candidate: nothing about age, family, health, religion, ethnicity, nationality, disability, orientation or criminal record. This saves an AI-generated DRAFT only after the person approves the proposal, and the draft must still be reviewed and approved by a person before anyone uses it. You never score, rank or advise on candidates.`,
  schema: z.object({ vacancyId: uuid, questions: z.array(z.object({ competency: z.string().max(60), question: z.string().max(400), lookFor: z.string().max(400) }).strict()).min(3).max(12) }).strict(),
  async execute(env, args) {
    const vacancy = obj(await env.run("suite.get", { id: args.vacancyId }));
    if (vacancy.collection !== "vacancies") return { error: "That is not a vacancy." };
    const checked = validateQuestions(args.questions);
    if (!checked.ok) return { error: "Not proposed: the draft questions were not acceptable. Fix these and try again.", problems: checked.problems.map((item) => cleanText(item, 200)) };
    const title = cleanText(str(obj(vacancy.data).title) || str(vacancy.reference), 100);
    const proposal = await env.propose({
      tool: "propose_interview_questions", args: { vacancyId: args.vacancyId, questions: checked.questions },
      summary: `Save ${checked.questions.length} AI-drafted interview questions for "${title}" as a draft plan for review`,
      preview: { vacancy: title, label: "AI-generated draft. A person must read, edit and approve every question before it is used.", questions: checked.questions.map((q) => ({ competency: q.competency, question: q.question, lookFor: q.lookFor })) },
    });
    return { status: "awaiting_approval", proposalId: proposal.id, note: "This has NOT been saved. The person must approve it on the card shown to them, and the saved plan is still only a draft until a person approves it for use." };
  },
});

export const toolSpecs: readonly Spec<z.ZodType>[] = [getRoster, findCover, findEmployee, labourCosts, leaveBalance, proposeAssignment, proposePublish, findVacancy, proposeQuestions];
export const toolByName = (name: string) => toolSpecs.find((spec) => spec.name === name);
export const hasAny = (capabilities: readonly string[], anyOf: readonly string[]) => anyOf.some((cap) => capabilities.includes(cap));
/** The tools this person may use at all. The model is only told about these. */
export const toolsFor = (capabilities: readonly string[]) => (capabilities.includes("ai.theo") ? toolSpecs.filter((spec) => hasAny(capabilities, spec.anyOf)) : []);

/** The model's view of a tool. */
export const declaration = (spec: Spec<z.ZodType>) => ({ name: spec.name, description: spec.description, parametersJsonSchema: z.toJSONSchema(spec.schema, { target: "draft-7", io: "input" }) });

export const hashArgs = (value: unknown) => createHash("sha256").update(canonicalJson(value ?? {})).digest("hex");
export type ToolOutcome = { outcome: "ok" | "denied" | "invalid" | "unknown" | "error"; result: unknown; argsHash: string; proposalId?: string };
const statusOf = (error: unknown) => (error && typeof error === "object" && typeof (error as { status?: unknown }).status === "number" ? (error as { status: number }).status : 0);

/** Runs one model-requested tool call. Never throws: a refusal or failure comes back as a result the model can read. */
export async function runTool(env: ToolEnv, name: string, rawArgs: unknown): Promise<ToolOutcome> {
  const argsHash = hashArgs(rawArgs);
  const spec = toolByName(name);
  if (!spec) return { outcome: "unknown", argsHash, result: { error: "There is no such tool." } };
  if (!env.capabilities.includes("ai.theo") || !hasAny(env.capabilities, spec.anyOf)) return { outcome: "denied", argsHash, result: { error: "Your account does not have permission to use this." } };
  const parsed = spec.schema.safeParse(rawArgs ?? {});
  if (!parsed.success) return { outcome: "invalid", argsHash, result: { error: "Those arguments were not valid.", problems: parsed.error.issues.slice(0, 4).map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`) } };
  let proposalId: string | undefined;
  const wrapped: ToolEnv = { ...env, propose: async (proposal) => { const made = await env.propose(proposal); proposalId = made.id; return made; } };
  try {
    const result = await spec.execute(wrapped, parsed.data);
    return { outcome: "ok", argsHash, result, proposalId };
  } catch (error) {
    const status = statusOf(error);
    const message = error instanceof Error ? cleanText(error.message, 200) : "That could not be completed.";
    if (status === 403 || status === 404) return { outcome: "denied", argsHash, result: { error: status === 403 ? "Your account does not have permission to use this." : "Not found." } };
    if (status >= 400 && status < 500) return { outcome: "error", argsHash, result: { error: message } };
    return { outcome: "error", argsHash, result: { error: "That could not be completed right now." } };
  }
}

/** What an approved proposal runs. Reached only from the approval path, never from a model tool call. */
export async function executeApproved(run: Runner, tool: string, args: Record<string, unknown>) {
  if (tool === "propose_shift_assignment") {
    const parsed = z.object({ shiftId: uuid, employeeId: uuid.nullable(), shiftVersion: z.number().int().min(1) }).strict().parse(args);
    // No force flag: if anything has changed so that a rule now objects, the action fails and a manager decides in the roster.
    return run("workforce.assign", { id: parsed.shiftId, employeeId: parsed.employeeId, version: parsed.shiftVersion });
  }
  if (tool === "propose_publish_roster") {
    const parsed = z.object({ from: date, to: date, siteId: uuid.optional() }).strict().parse(args);
    return run("workforce.publish", parsed);
  }
  if (tool === "propose_interview_questions") {
    const parsed = z.object({ vacancyId: uuid, questions: z.array(z.unknown()).min(3).max(12) }).strict().parse(args);
    return run("recruitment.saveInterviewDraft", parsed);
  }
  throw new Error("Unknown action.");
}
export const actionCapabilities = (tool: string) => toolByName(tool)?.anyOf ?? [];
