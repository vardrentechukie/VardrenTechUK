import "server-only";
import { database } from "@/server/database";
import type { Db } from "@/server/chat";
import { HttpError } from "@/server/auth-session";
import { claimedTenant, readCookie, sessionHandle } from "@/lib/identity/cookie";
import { sessionCookie } from "@/lib/identity/session";
import { currentSession } from "./session";

export type IdentityRequestSession = {
  user: { id: string; name: string; email: string; twoFactorEnabled: true; updatedAt: Date };
  session: { id: string; createdAt: Date };
  /** The company this session belongs to, from the tenant. Null for Vardren staff. */
  organizationId: string | null;
  provider: "identity-platform";
};

/** Names of both cookie forms, so local development over http works. */
const cookieOf = (headers: Headers) => {
  const header = headers.get("cookie");
  return readCookie(header, sessionCookie(true).name) ?? readCookie(header, sessionCookie(false).name);
};

/** The signed-in person for an Identity Platform session, or a 401/403 HttpError. */
export async function identitySession(headers: Headers, options: { recentSeconds?: number } = {}): Promise<IdentityRequestSession> {
  const cookie = cookieOf(headers);
  if (!cookie) throw new HttpError(401, "Sign in to Vardren.");
  const tenantId = claimedTenant(cookie);
  if (tenantId === undefined) throw new HttpError(401, "Your session has expired or was revoked. Sign in again.");
  let organizationId: string | null = null;
  if (tenantId !== null) {
    const { data, error } = await (database() as unknown as Db).from("organizations").select("id").eq("identity_tenant_id", tenantId).maybeSingle();
    if (error) throw new Error("Could not check the sign-in company.");
    if (!data) throw new HttpError(401, "Your session has expired or was revoked. Sign in again.");
    organizationId = (data as { id: string }).id;
  }
  const { verified, appUserId } = await currentSession(tenantId, cookie, options);
  const { data: profile } = await (database() as unknown as Db).from("profiles").select("full_name").eq("id", appUserId).maybeSingle();
  const authTime = new Date((verified.auth_time ?? 0) * 1000);
  return {
    user: { id: appUserId, name: (profile as { full_name?: string } | null)?.full_name ?? verified.email ?? "", email: verified.email ?? "", twoFactorEnabled: true, updatedAt: new Date(0) },
    session: { id: sessionHandle(cookie), createdAt: authTime },
    organizationId, provider: "identity-platform",
  };
}
