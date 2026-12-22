import "server-only";
import { database } from "@/server/database";
import type { Db } from "@/server/chat";
import { HttpError } from "@/server/auth-session";
import { getAuth } from "firebase-admin/auth";
import { getApps } from "firebase-admin/app";
import { createCompanyTenant } from "@/lib/identity/provision";
import { companyAuth, staffAuth } from "@/lib/identity/admin";

const db = () => database() as unknown as Db;

/**
 * Makes sure a company has its Identity Platform tenant and returns its id. Safe to call more than once and from two requests at
 * once: only one tenant is ever recorded, and a tenant created by the loser of a race is deleted again.
 */
export async function ensureCompanyTenant(organizationId: string): Promise<string> {
  const { data, error } = await db().from("organizations").select("identity_tenant_id").eq("id", organizationId).maybeSingle();
  if (error || !data) throw new HttpError(404, "Company not found.");
  const existing = (data as { identity_tenant_id: string | null }).identity_tenant_id;
  if (existing) return existing;
  staffAuth(); // initialises the Admin SDK app
  const manager = getAuth(getApps()[0]).tenantManager();
  const tenantId = await createCompanyTenant(manager, organizationId);
  const { data: updated } = await db().from("organizations").update({ identity_tenant_id: tenantId }).eq("id", organizationId).is("identity_tenant_id", null).select("identity_tenant_id");
  if (Array.isArray(updated) && updated.length === 1) return tenantId;
  await manager.deleteTenant(tenantId).catch(() => undefined);
  const { data: winner } = await db().from("organizations").select("identity_tenant_id").eq("id", organizationId).maybeSingle();
  const found = (winner as { identity_tenant_id: string | null } | null)?.identity_tenant_id;
  if (!found) throw new Error("The company's sign-in tenant could not be recorded.");
  return found;
}

export const userAdminFor = (tenantId: string) => companyAuth(tenantId);
