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
  tint: "lavender" | "blush" | "mint" | "sky" | "butter" | "peach";
};

export const groupMeta: Record<ModuleGroup, { title: string; body: string }> = {
  frontline: { title: "Frontline operations", body: "What happens on site and in the control room, recorded once and seen live." },
  people: { title: "People and workforce", body: "Who is on shift, whether they are licensed, and what they are paid." },
  business: { title: "Clients and business", body: "The sites you protect, the clients you report to and how you perform." },
};

/** The ten Vardren product areas shown on the website. */
export const modules: MarketingModule[] = [
  { slug: "security-operations", name: "Security Operations", group: "frontline", icon: ShieldAlert, tint: "lavender", summary: "Occurrence books, incidents, statements and evidence.", features: ["Incident reporting with priorities and timelines", "Tamper-evident daily occurrence book", "Pocket notebook entries that lock when finalised", "Witness statements and protected evidence"] },
  { slug: "command-and-control", name: "Command & Control", group: "frontline", icon: Radio, tint: "blush", summary: "Live deployments, incident dispatch and officer welfare.", features: ["Live board of officers and incidents", "Dispatch with escalation timers", "Welfare checks and lone worker monitoring", "Controller handover and control log"] },
  { slug: "site-management", name: "Site Management", group: "frontline", icon: MapPinned, tint: "mint", summary: "Assignment instructions, risk assessments and patrols.", features: ["Assignment instructions per site", "Site risk assessments", "Patrol routes, checkpoints and schedules", "Missed checkpoint exceptions"] },
  { slug: "communications", name: "Communications", group: "frontline", icon: MessagesSquare, tint: "sky", summary: "Internal messaging, announcements and shift handovers.", features: ["Direct messages, groups and site channels", "Priority broadcasts with tracked acknowledgement", "Shift handovers", "Guest channels for clients"] },
  { slug: "workforce-management", name: "Workforce Management", group: "people", icon: CalendarClock, tint: "butter", summary: "Rostering, scheduling, shift allocation and deployment.", features: ["Rosters and shift patterns", "Open shifts and availability", "Coverage by site", "Shift templates, swaps and overtime"] },
  { slug: "time-and-attendance", name: "Time & Attendance", group: "people", icon: Clock, tint: "peach", summary: "Clocking in, timesheets and payroll integration.", features: ["Clock in and out on the officer's device", "Timesheets for review", "Attendance and working time exceptions", "Payroll export"] },
  { slug: "human-resources", name: "Human Resources", group: "people", icon: Users, tint: "lavender", summary: "Employee records, recruitment, onboarding, absence and performance.", features: ["Employee records and contracts", "Recruitment from vacancy to offer", "Onboarding and offboarding", "Leave, absence and HR cases"] },
  { slug: "compliance", name: "Compliance", group: "people", icon: BadgeCheck, tint: "mint", summary: "SIA licences, vetting, training and qualifications.", features: ["SIA licence records and expiry dates", "Vetting and right to work", "Training and qualifications", "Compliance matrix across your workforce"] },
  { slug: "client-portal", name: "Client Portal", group: "business", icon: Handshake, tint: "sky", summary: "Client reporting, service performance and operational visibility.", features: ["Reports published to each client", "Service performance against agreed levels", "Updates you choose to share", "Timed and tracked client requests"] },
  { slug: "analytics", name: "Analytics", group: "business", icon: BarChart3, tint: "blush", summary: "Workforce costs, operational performance and compliance reporting.", features: ["Operational performance by site", "Workforce and payroll costs", "Compliance reporting", "Exports for clients and tenders"] },
];

export const tintClass: Record<MarketingModule["tint"], string> = {
  lavender: "bg-(--mk-lavender)",
  blush: "bg-(--mk-blush)",
  mint: "bg-(--mk-mint)",
  sky: "bg-(--mk-sky)",
  butter: "bg-(--mk-butter)",
  peach: "bg-(--mk-peach)",
};
