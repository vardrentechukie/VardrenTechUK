import type * as React from "react";
import { iconFor } from "@/prototype/suite/icons";
import type { SuiteApps } from "@/prototype/suite/client";

export type Quick = { label: string; app: string; nav: string; intent: string; Icon: React.ElementType };
const quickActions: { label: string; app: string; target: string; intent: string; icon: string }[] = [
  { label: "New shift", app: "workforce", target: "roster", intent: "shifts", icon: "CalendarPlus" },
  { label: "Add employee", app: "hr", target: "employees", intent: "employees", icon: "UserPlus" },
  { label: "Request leave", app: "workplace", target: "leave-requests", intent: "leave-requests", icon: "Plane" },
  { label: "Report absence", app: "workplace", target: "absences", intent: "absences", icon: "Thermometer" },
  { label: "Record an SIA licence", app: "compliance", target: "licences", intent: "licences", icon: "BadgeCheck" },
  { label: "Add a client", app: "clients", target: "clients", intent: "clients", icon: "Building2" },
  { label: "Add a vacancy", app: "recruitment", target: "vacancies", intent: "vacancies", icon: "Megaphone" },
];
/** The common "new" jobs this person can reach. The page itself still checks whether they may create there. */
export function quickFor(data: SuiteApps): Quick[] {
  return quickActions.flatMap((action) => {
    const entry = data.apps.find((candidate) => candidate.id === action.app)?.nav.find((nav) => !nav.hidden && ((nav.kind === "collection" && nav.collection === action.target && !nav.statuses) || (nav.kind === "view" && nav.view === action.target)));
    return entry ? [{ label: action.label, app: action.app, nav: entry.id, intent: action.intent, Icon: iconFor(action.icon) }] : [];
  });
}
