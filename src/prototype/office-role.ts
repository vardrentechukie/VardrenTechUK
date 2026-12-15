import type { Capability } from "@/config/roles";

/** Administrators and office roles (HR, scheduling, payroll, compliance, recruitment, clients). They are not tied to one site and get the full workspace on every device. */
export const officeCapabilities = ["admin", "hr.manage", "workforce.manage", "payroll.manage", "compliance.manage", "clients.manage", "recruitment"] as const satisfies readonly Capability[];
export const isOfficeRole = (can: (capability?: Capability) => boolean) => officeCapabilities.some((capability) => can(capability));
