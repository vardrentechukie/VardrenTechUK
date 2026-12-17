import { Banknote, BarChart3, Building2, CalendarClock, Eye, FileText, MessagesSquare, Radio, ShieldAlert, Users, type LucideIcon } from "lucide-react";

export type ModuleGroup = "frontline" | "people" | "business";

export type MarketingModule = {
  slug: string;
  name: string;
  group: ModuleGroup;
  icon: LucideIcon;
  /** One line for cards and the marquee. */
  summary: string;
  /** What is inside, in plain words. Every item exists in the product today. */
  features: string[];
  /** Page headline and opening paragraph for the module page. */
  headline: string;
  intro: string;
  /** Who uses it day to day. */
  users: string[];
  /** Modules it shares records with, by slug. */
  connects: string[];
  tint: "lavender" | "blush" | "mint" | "sky" | "butter" | "peach";
};

export const groupMeta: Record<ModuleGroup, { title: string; body: string }> = {
  frontline: { title: "Frontline operations", body: "What happens on site and in the control room, recorded once and seen live." },
  people: { title: "People and workforce", body: "Who is on shift, whether they are licensed, and what they are paid." },
  business: { title: "Clients and business", body: "The sites you protect, the clients you report to and how you perform." },
};

/**
 * The ten modules a company buys. They are the same modules the workspace switches on and off (see `modules` in config/suite/apps.ts):
 * each slug here is a module there, with the same members. "My work" and "Settings" come with every plan, so they are not listed.
 */
export const modules: MarketingModule[] = [
  { slug: "control-room", name: "Control room", group: "frontline", icon: Radio, tint: "blush", summary: "Live board, dispatch, welfare, lone worker and patrols.", features: ["Live board of officers and incidents", "Dispatch, escalations and major incidents", "Welfare checks and lone worker monitoring", "Patrol routes, checkpoints and schedules", "Response jobs and keyholding"], headline: "See every deployment live, and act on it.", intro: "Control rooms and supervisors work from a live board of officers and incidents. Dispatch the right person, start escalation timers on anything unanswered, run welfare checks and lone worker monitoring, and hand over to the next controller with the log intact. Patrol routes, checkpoints and missed-checkpoint exceptions sit in the same place, so the control room and the field work from one picture.", users: ["Control room operators", "Duty managers", "Supervisors", "Mobile patrol officers"], connects: ["incidents-and-records", "communications", "workforce"] },
  { slug: "incidents-and-records", name: "Incidents and records", group: "frontline", icon: ShieldAlert, tint: "lavender", summary: "Incidents, occurrence book, statements and protected evidence.", features: ["Incident reporting with priorities and timelines", "Tamper-evident daily occurrence book", "Pocket notebook entries that lock when finalised", "Witness statements and medical reports", "Evidence with hashes, chain of custody and disclosure packages"], headline: "Every incident, entry and statement, recorded once and kept intact.", intro: "Officers record what happens on shift on their own device: incidents with priorities and timelines, the daily occurrence book, pocket notebook entries, witness statements and medical reports. Records lock when they are finalised, corrections are added alongside the original, and evidence is stored with a hash and a chain of custody.", users: ["Security officers", "Supervisors", "Investigators"], connects: ["control-room", "intelligence", "clients-and-sites"] },
  { slug: "intelligence", name: "Intelligence", group: "frontline", icon: Eye, tint: "sky", summary: "Intelligence reports, persons, vehicles, exclusions and warning markers.", features: ["Intelligence reports with review and approval", "Persons and vehicles of interest", "Exclusions and warning markers", "Locations, sightings and associations", "Intelligence briefings"], headline: "Share what matters, with the right people only.", intro: "Intelligence reports, persons, vehicles, exclusions and warning markers, with access limited to the people who need them. Warning markers are proposed and then approved, and nothing is shared between companies.", users: ["Intelligence reviewers", "Retail crime and door teams", "Supervisors"], connects: ["incidents-and-records", "control-room", "workforce"] },
  { slug: "communications", name: "Communications", group: "frontline", icon: MessagesSquare, tint: "mint", summary: "Internal messaging, announcements and shift handovers.", features: ["Direct messages, groups and site channels", "Priority broadcasts with tracked acknowledgement", "Shift handovers", "Guest channels for clients"], headline: "Tell the right people, and know they got it.", intro: "Direct messages, groups and channels for every site and incident, plus priority broadcasts that must be acknowledged. Shift handovers sit in the same place, and guest channels let you keep clients informed without sharing your internal conversations.", users: ["Everyone on shift", "Control rooms", "Clients, through guest channels"], connects: ["control-room", "incidents-and-records", "clients-and-sites"] },
  { slug: "workforce", name: "Workforce", group: "people", icon: CalendarClock, tint: "butter", summary: "Rostering, availability, clocking in, timesheets and cover.", features: ["Rosters, shift templates and open shifts", "Availability, swaps and overtime", "Coverage by site", "Clock in and out on the officer's device", "Timesheets and working time exceptions"], headline: "Rosters built from people who can actually work the shift.", intro: "Plan shifts and patterns for every site, publish open shifts, collect availability and manage swaps and overtime. Officers clock in and out on their own device against the shift they were rostered for, and supervisors review timesheets and exceptions in one place. Coverage views show where a site is short before it becomes a problem.", users: ["Schedulers", "Operations managers", "Security officers"], connects: ["people", "payroll", "clients-and-sites"] },
  { slug: "payroll", name: "Payroll", group: "people", icon: Banknote, tint: "peach", summary: "Pay periods, rates, review, export and payslips.", features: ["Pay periods and pay rates", "Payroll review against timesheets", "Allowances, deductions and expenses", "Payroll export", "Payslips for employees"], headline: "Hours worked, checked and ready to export.", intro: "Pay periods and rates, a review of approved hours before anything is exported, allowances, deductions and expenses, and payslips for each employee. Payroll is separate from Workforce, so a company can run rosters and timesheets without it. Calculations are done by fixed rules, never by AI.", users: ["Payroll teams", "Finance teams", "Employees, for their own payslips"], connects: ["workforce", "people", "reports"] },
  { slug: "people", name: "People", group: "people", icon: Users, tint: "lavender", summary: "Employee records, recruitment, SIA licensing, vetting and training.", features: ["Employee records, contracts and onboarding", "Leave, absence and restricted HR cases", "Recruitment from vacancy to offer", "SIA licences, vetting and right to work", "Training, qualifications and the compliance matrix"], headline: "Every employee record, from first application to last day.", intro: "Employee records and contracts, recruitment from vacancy to offer, onboarding and offboarding, leave, absence and HR cases, with SIA licence records, vetting, right to work, qualifications and training in the same module. When an applicant is hired, their record carries straight into the roster and the compliance matrix.", users: ["HR teams", "Recruiters", "Compliance managers", "Managers"], connects: ["workforce", "payroll", "reports"] },
  { slug: "clients-and-sites", name: "Clients and sites", group: "business", icon: Building2, tint: "sky", summary: "Clients, contracts, sites, service levels and the client portal.", features: ["Clients, contacts and contracts", "Sites with assignment instructions and risk assessments", "Service levels", "Reports published to each client", "Timed and tracked client requests"], headline: "Show clients the service they are paying for.", intro: "Keep clients, contracts and sites together, with the assignment instructions and risk assessments each site needs. Publish reports to each client, show service performance against what you agreed, and receive their requests timed and tracked, so nothing is lost in an inbox.", users: ["Account managers", "Operations managers", "Your clients"], connects: ["workforce", "incidents-and-records", "reports"] },
  { slug: "library-and-assets", name: "Library and assets", group: "business", icon: FileText, tint: "mint", summary: "Forms, policies, site documents and the asset register.", features: ["Smart forms and submissions", "Policies and site documents", "Reference library", "Asset register with issue and return", "Asset inspections and maintenance"], headline: "The documents and equipment your teams rely on, in one place.", intro: "Forms, policies, assignment instructions, risk assessments and emergency procedures, with a reference library for codes. The asset register covers radios, cameras, phones, uniforms, keys and vehicles: issue, return, inspection and maintenance.", users: ["Operations managers", "Supervisors", "Everyone on shift, to read"], connects: ["clients-and-sites", "people", "incidents-and-records"] },
  { slug: "reports", name: "Reports", group: "business", icon: BarChart3, tint: "blush", summary: "Operational insights, saved reports and exports.", features: ["Operational insights by site", "Saved reports", "Workforce, HR and compliance figures", "Exports for clients and tenders"], headline: "Run the business on numbers you can trust.", intro: "Reporting across operations, workforce, HR and compliance, built from the same records your teams use every day. Save the reports you need and export them for client reviews, tenders and board packs.", users: ["Directors", "Operations managers", "Finance teams"], connects: ["workforce", "people", "clients-and-sites"] },
];

/** Website addresses from before the modules were merged, and the module that now holds each. */
export const legacyModuleSlugs: Record<string, string> = {
  "security-operations": "incidents-and-records", "command-and-control": "control-room", "site-management": "clients-and-sites",
  "workforce-management": "workforce", "time-and-attendance": "workforce", "human-resources": "people", compliance: "people",
  "client-portal": "clients-and-sites", analytics: "reports",
};

export const tintClass: Record<MarketingModule["tint"], string> = {
  lavender: "bg-(--mk-lavender)",
  blush: "bg-(--mk-blush)",
  mint: "bg-(--mk-mint)",
  sky: "bg-(--mk-sky)",
  butter: "bg-(--mk-butter)",
  peach: "bg-(--mk-peach)",
};

export const moduleBySlug = (slug: string) => modules.find((m) => m.slug === slug);
/** A module slug, or an older one mapped to its module. */
export const currentModuleSlug = (slug: string) => (moduleBySlug(slug) ? slug : legacyModuleSlugs[slug]);
