import { randomUUID } from "node:crypto";
import { z, ZodError } from "zod";
import { database } from "@/server/database";
import type { Db } from "@/server/chat";
import { HttpError, verifySameOrigin } from "@/server/auth-session";
import { readLimitedBody } from "@/server/http";
import { getLocalAuth } from "@/lib/local-auth/server";
import { clientIpForRateLimit } from "@/lib/local-auth/client-ip";
import { countAttempt } from "@/server/rate-limit";
import { authProvider } from "@/lib/identity/config";
import { sessionCookie } from "@/lib/identity/session";
import { claimedTenant, readCookie } from "@/lib/identity/cookie";
import { createServerSession, tenantForOrganization } from "@/server/identity/session";
import { companyAuth, staffAuth } from "@/lib/identity/admin";
import { recordSecurityEvent } from "@/server/identity/events";

const headers = { "Cache-Control": "no-store" };
const body = z.object({ idToken: z.string().min(20).max(6000), company: z.string().regex(/^[a-z0-9-]{1,64}$/).optional() });
/** Every sign-in failure reads the same, so the response never says whether an account or company exists. */
const generic = () => Response.json({ error: "We could not sign you in. Check your details and try again." }, { status: 401, headers });
const secure = () => (process.env.BETTER_AUTH_URL ?? "").startsWith("https://");

const requestIdOf = () => randomUUID();

/** Exchanges a completed browser sign-in (password plus authenticator) for the server session cookie. */
export async function POST(request: Request) {
  const requestId = requestIdOf();
  try {
    if (authProvider() !== "identity-platform") return Response.json({ error: "Not found." }, { status: 404, headers });
    verifySameOrigin(request);
    const { database: local } = await getLocalAuth();
    if (await countAttempt(local, "idp-session:" + clientIpForRateLimit(request.headers), 60_000) > 20) throw new HttpError(429, "Too many attempts. Try again in a minute.");
    const input = body.parse(JSON.parse(new TextDecoder().decode(await readLimitedBody(request, 8192))));
    let tenantId: string | null = null;
    let organizationId: string | null = null;
    if (input.company) {
      const { data } = await (database() as unknown as Db).from("organizations").select("id,suspended_at").eq("slug", input.company).maybeSingle();
      const org = data as { id: string; suspended_at: string | null } | null;
      if (!org || org.suspended_at) { await recordSecurityEvent({ type: "auth.sign_in", outcome: "denied", requestId, detail: { reason: org ? "company_suspended" : "unknown_company" } }); return generic(); }
      organizationId = org.id;
      tenantId = await tenantForOrganization(org.id).catch(() => null);
      if (!tenantId) { await recordSecurityEvent({ type: "auth.sign_in", outcome: "denied", organizationId, requestId, detail: { reason: "tenant_missing" } }); return generic(); }
    }
    try {
      const started = await createServerSession(tenantId, input.idToken);
      const cookie = sessionCookie(secure());
      await recordSecurityEvent({ type: "auth.sign_in", outcome: "success", actorUserId: started.appUserId, subjectUserId: started.appUserId, organizationId, requestId });
      const response = Response.json({ ok: true }, { headers });
      response.headers.append("Set-Cookie", `${cookie.name}=${started.cookie}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${cookie.options.maxAge}${cookie.options.secure ? "; Secure" : ""}`);
      return response;
    } catch (error) {
      await recordSecurityEvent({ type: "auth.sign_in", outcome: "failure", organizationId, requestId, detail: { code: error instanceof HttpError && error.details && typeof error.details === "object" && "code" in error.details ? String((error.details as { code: unknown }).code) : "error" } });
      if (error instanceof HttpError && error.status < 500) return generic();
      throw error;
    }
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({ error: "Invalid request." }, { status: 400, headers });
    if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status, headers });
    console.error(`[identity] sign-in failed (${requestId}): ${error instanceof Error ? error.name : "unknown"}`);
    return Response.json({ error: "This operation could not be completed. Please retry." }, { status: 500, headers });
  }
}

/** Signs out. `?everywhere=1` also revokes every session and refresh token of the person, on every device. */
export async function DELETE(request: Request) {
  try {
    verifySameOrigin(request);
    const names = [sessionCookie(true).name, sessionCookie(false).name];
    const cookieHeader = request.headers.get("cookie");
    const session = names.map((name) => readCookie(cookieHeader, name)).find(Boolean);
    const everywhere = new URL(request.url).searchParams.get("everywhere") === "1";
    if (session && everywhere) {
      const tenant = claimedTenant(session);
      if (tenant !== undefined) {
        const auth = tenant === null ? staffAuth() : companyAuth(tenant);
        const verified = await auth.verifySessionCookie(session, true).catch(() => null);
        if (verified) { await auth.revokeRefreshTokens(verified.uid); await recordSecurityEvent({ type: "auth.sessions_revoked", outcome: "success", requestId: requestIdOf(), detail: { scope: "all_devices" } }); }
      }
    }
    const response = Response.json({ ok: true }, { headers });
    for (const name of names) response.headers.append("Set-Cookie", `${name}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${name.startsWith("__Host-") ? "; Secure" : ""}`);
    return response;
  } catch (error) {
    if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status, headers });
    return Response.json({ error: "This operation could not be completed. Please retry." }, { status: 500, headers });
  }
}
