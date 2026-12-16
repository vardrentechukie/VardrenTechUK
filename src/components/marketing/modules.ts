import { BarChart3, BadgeCheck, CalendarClock, Clock, Handshake, MapPinned, MessagesSquare, Radio, ShieldAlert, Users, type LucideIcon } from "lucide-react";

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

/** The ten Vardren product areas shown on the website. */
export const modules: MarketingModule[] = [
  { slug: "security-operations", name: "Security Operations", group: "frontline", icon: ShieldAlert, tint: "lavender", summary: "Occurrence books, incidents, statements and evidence.", features: ["Incident reporting with priorities and timelines", "Tamper-evident daily occurrence book", "Pocket notebook entries that lock when finalised", "Witness statements and protected evidence"], headline: "Every incident, entry and statement, recorded once and kept intact.", intro: "Officers record what happens on shift on their own device: incidents with priorities and timelines, the daily occurrence book, pocket notebook entries and witness statements. Records lock when they are finalised, corrections are added alongside the original, and evidence is stored with a hash and a chain of custody.", users: ["Security officers", "Supervisors", "Control room operators"], connects: ["command-and-control", "site-management", "client-portal"] },
  { slug: "command-and-control", name: "Command & Control", group: "frontline", icon: Radio, tint: "blush", summary: "Live deployments, incident dispatch and officer welfare.", features: ["Live board of officers and incidents", "Dispatch with escalation timers", "Welfare checks and lone worker monitoring", "Controller handover and control log"], headline: "See every deployment live, and act on it.", intro: "Control rooms and supervisors work from a live board of officers and incidents. Dispatch the right person, start escalation timers on anything unanswered, run welfare checks and lone worker monitoring, and hand over to the next controller with the log intact.", users: ["Control room operators", "Duty managers", "Supervisors"], connects: ["security-operations", "communications", "workforce-management"] },
  { slug: "site-management", name: "Site Management", group: "frontline", icon: MapPinned, tint: "mint", summary: "Assignment instructions, risk assessments and patrols.", features: ["Assignment instructions per site", "Site risk assessments", "Patrol routes, checkpoints and schedules", "Missed checkpoint exceptions"], headline: "Every site set up properly, before the first shift.", intro: "Keep assignment instructions and risk assessments with the site they belong to, and plan patrol routes with checkpoints and schedules. Missed checkpoints are raised as exceptions, so you know about them before the client does.", users: ["Operations managers", "Supervisors", "Security officers"], connects: ["security-operations", "workforce-management", "client-portal"] },
  { slug: "communications", name: "Communications", group: "frontline", icon: MessagesSquare, tint: "sky", summary: "Internal messaging, announcements and shift handovers.", features: ["Direct messages, groups and site channels", "Priority broadcasts with tracked acknowledgement", "Shift handovers", "Guest channels for clients"], headline: "Tell the right people, and know they got it.", intro: "Direct messages, groups and channels for every site and incident, plus priority broadcasts that must be acknowledged. Shift handovers sit in the same place, and guest channels let you keep clients informed without sharing your internal conversations.", users: ["Everyone on shift", "Control rooms", "Clients, through guest channels"], connects: ["command-and-control", "security-operations", "client-portal"] },
  { slug: "workforce-management", name: "Workforce Management", group: "people", icon: CalendarClock, tint: "butter", summary: "Rostering, scheduling, shift allocation and deployment.", features: ["Rosters and shift patterns", "Open shifts and availability", "Coverage by site", "Shift templates, swaps and overtime"], headline: "Rosters built from people who can actually work the shift.", intro: "Plan shifts and patterns for every site, publish open shifts, collect availability and manage swaps and overtime. Coverage views show where a site is short before it becomes a problem, and compliance records sit next to the roster.", users: ["Schedulers", "Operations managers", "Security officers"], connects: ["compliance", "time-and-attendance", "site-management"] },
  { slug: "time-and-attendance", name: "Time & Attendance", group: "people", icon: Clock, tint: "peach", summary: "Clocking in, timesheets and payroll integration.", features: ["Clock in and out on the officer's device", "Timesheets for review", "Attendance and working time exceptions", "Payroll export"], headline: "Hours worked, proven and ready for payroll.", intro: "Officers clock in and out on their own device against the shift they were rostered for. Supervisors review timesheets, deal with attendance and working time exceptions in one place, and export approved hours to payroll.", users: ["Security officers", "Supervisors", "Payroll teams"], connects: ["workforce-management", "human-resources", "analytics"] },
  { slug: "human-resources", name: "Human Resources", group: "people", icon: Users, tint: "lavender", summary: "Employee records, recruitment, onboarding, absence and performance.", features: ["Employee records and contracts", "Recruitment from vacancy to offer", "Onboarding and offboarding", "Leave, absence and HR cases"], headline: "Every employee record, from first application to last day.", intro: "Employee records and contracts, recruitment from vacancy to offer, onboarding and offboarding, leave, absence and HR cases. When an applicant is hired, their record carries straight into the roster and the compliance matrix.", users: ["HR teams", "Recruiters", "Managers"], connects: ["compliance", "workforce-management", "time-and-attendance"] },
  { slug: "compliance", name: "Compliance", group: "people", icon: BadgeCheck, tint: "mint", summary: "SIA licences, vetting, training and qualifications.", features: ["SIA licence records and expiry dates", "Vetting and right to work", "Training and qualifications", "Compliance matrix across your workforce"], headline: "Know who is licensed, vetted and trained, at a glance.", intro: "SIA licence records and expiry dates, vetting, right to work, qualifications, training and site inductions, brought together in a compliance matrix. Audit preparation views help you get ready for inspections and tenders.", users: ["Compliance managers", "HR teams", "Schedulers"], connects: ["workforce-management", "human-resources", "analytics"] },
  { slug: "client-portal", name: "Client Portal", group: "business", icon: Handshake, tint: "sky", summary: "Client reporting, service performance and operational visibility.", features: ["Reports published to each client", "Service performance against agreed levels", "Updates you choose to share", "Timed and tracked client requests"], headline: "Show clients the service they are paying for.", intro: "Publish reports to each client, show service performance against what you agreed, and share the updates you choose. Client requests arrive timed and tracked, so nothing is lost in an inbox.", users: ["Account managers", "Operations managers", "Your clients"], connects: ["security-operations", "analytics", "communications"] },
  { slug: "analytics", name: "Analytics", group: "business", icon: BarChart3, tint: "blush", summary: "Workforce costs, operational performance and compliance reporting.", features: ["Operational performance by site", "Workforce and payroll costs", "Compliance reporting", "Exports for clients and tenders"], headline: "Run the business on numbers you can trust.", intro: "Reporting across operations, workforce, HR, compliance, payroll and clients, built from the same records your teams use every day. Export what you need for client reviews, tenders and board packs.", users: ["Directors", "Operations managers", "Finance teams"], connects: ["time-and-attendance", "compliance", "client-portal"] },
];

export const tintClass: Record<MarketingModule["tint"], string> = {
  lavender: "bg-(--mk-lavender)",
  blush: "bg-(--mk-blush)",
  mint: "bg-(--mk-mint)",
  sky: "bg-(--mk-sky)",
  butter: "bg-(--mk-butter)",
  peach: "bg-(--mk-peach)",
};

export const moduleBySlug = (slug: string) => modules.find((m) => m.slug === slug);
