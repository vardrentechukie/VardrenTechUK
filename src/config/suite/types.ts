import type { Capability } from "../roles";

/** Every Vardren application. The id is also the route segment: /<company>/<id>. */
export const appIds = [
  "operations", "command", "intelligence", "communications", "patrols", "evidence",
  "hr", "workforce", "compliance", "recruitment", "workplace", "payroll",
  "clients", "assets", "documents", "analytics", "portal", "admin",
] as const;
export type AppId = (typeof appIds)[number];

export type FieldType =
  | "text" | "longtext" | "number" | "money" | "date" | "datetime" | "time"
  | "select" | "multiselect" | "boolean" | "employee" | "site" | "email" | "phone";

export type Field = {
  key: string; label: string; type: FieldType; required?: boolean; options?: readonly string[]; hint?: string; max?: number;
};
export type Tone = "neutral" | "info" | "success" | "warning" | "critical";
export type Status = { code: string; label: string; tone: Tone };
/** A permitted move between statuses. Moves never skip the list: a record can only go where a transition says. */
export type Transition = { from: readonly string[]; to: string; label: string; caps?: readonly Capability[]; note?: boolean };
export type Sensitivity = "standard" | "hr" | "health" | "case" | "payroll";

export type Collection = {
  id: string;
  app: AppId;
  label: string;
  plural: string;
  prefix: string;
  sensitivity: Sensitivity;
  /** Holding any one of these lets someone read every record. */
  read: readonly Capability[];
  /** Holding any one of these lets someone create and change records. */
  write: readonly Capability[];
  /** Employees may read records linked to themselves, whatever else they hold. */
  self?: boolean;
  /** Employees may create records linked to themselves (leave requests, absence reports, HR requests). */
  selfCreate?: boolean;
  statuses: readonly Status[];
  initial: string;
  transitions?: readonly Transition[];
  /** Once a record reaches one of these statuses its content is locked; only status moves and notes remain. */
  locked?: readonly string[];
  employee?: "required" | "optional";
  site?: "required" | "optional";
  /** Field keys joined to make a record's title. */
  title: readonly string[];
  fields: readonly Field[];
  /** Field keys shown as table columns, in order. */
  columns?: readonly string[];
  note?: string;
};

export type NavKind =
  | { kind: "collection"; collection: string; statuses?: readonly string[] }
  | { kind: "legacy"; section: string; tab?: string }
  | { kind: "mobile"; screen: string }
  | { kind: "view"; view: string };
/**
 * A section that has been folded into another keeps its entry so old addresses and in-app links still work.
 * `hidden` takes it out of the side rail and search. `redirect` sends people to the section that now holds its content,
 * when they are allowed to open that section. Otherwise the entry opens as before.
 */
export type NavRedirect = { app: AppId; nav: string };
export type NavItem = { id: string; label: string; needs?: readonly Capability[]; hidden?: boolean; redirect?: NavRedirect } & NavKind;
export type AppGroup = "security" | "people" | "business";
export type App = {
  id: AppId; name: string; group: AppGroup; description: string; icon: string;
  /** Holding any one of these opens the application. Empty means every signed-in member. */
  needs: readonly Capability[];
  nav: readonly NavItem[];
};
