import "server-only";
import { database } from "@/server/database";
import type { Db } from "@/server/chat";
import { HttpError } from "@/server/auth-session";
import { companyAuth, staffAuth } from "@/lib/identity/admin";
import { readSession, startSession, SessionRefused } from "@/lib/identity/session";

/**
 * The tenant for an organisation comes from our database, never from the request. A company that has not been provisioned
 * in Identity Platform cannot sign in through it.
 */
export async function tenantForOrganization(organizationId: string) {
  const { data, error } = await (database() as unknown as Db).from("organizations").select("identity_tenant_id").eq("id", organizationId).maybeSingle();
  if (error) throw new Error("Could not load the organisation's identity settings.");
  if (!(data as { identity_tenant_id?: string | null } | null)?.identity_tenant_id) throw new HttpError(403, "This organisation is not set up for sign-in yet.", { code: "TENANT_NOT_PROVISIONED" });
  return (data as { identity_tenant_id: string | null }).identity_tenant_id as string;
}

/**
 * Maps a verified Google identity to the permanent Vardren user. Only a row that Vardren created and marked linked counts,
 * so an account that exists in Google but was never provisioned by Vardren is refused.
 */
export async function appUserFor(tenantId: string | null, uid: string) {
  let query = (database() as unknown as Db).from("user_identities").select("app_user_id").eq("provider", "identity-platform").eq("provider_uid", uid).eq("status", "linked");
  query = tenantId === null ? query.is("tenant_id", null) : query.eq("tenant_id", tenantId);
  const { data, error } = await query.maybeSingle();
  if (error) throw new Error("Could not check the sign-in identity.");
  if (!data) throw new HttpError(403, "This account has not been set up in Vardren.", { code: "IDENTITY_NOT_LINKED" });
  return (data as { app_user_id: string }).app_user_id;
}

const authFor = (tenantId: string | null) => (tenantId === null ? staffAuth() : companyAuth(tenantId));

const asHttp = (error: unknown) => {
  if (error instanceof SessionRefused) return new HttpError(error.code === "NO_SESSION" || error.code === "BAD_TOKEN" ? 401 : 403, error.message, { code: error.code });
  return error;
};

export async function createServerSession(tenantId: string | null, idToken: string) {
  try {
    const started = await startSession(authFor(tenantId), tenantId, idToken);
    const appUserId = await appUserFor(tenantId, started.uid);
    return { ...started, appUserId };
  } catch (error) { throw asHttp(error); }
}

export async function currentSession(tenantId: string | null, cookie: string | undefined, options: { recentSeconds?: number } = {}) {
  try {
    const verified = await readSession(authFor(tenantId), tenantId, cookie, options);
    return { verified, appUserId: await appUserFor(tenantId, verified.uid) };
  } catch (error) { throw asHttp(error); }
}
