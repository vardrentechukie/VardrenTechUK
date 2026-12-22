import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { database } from "@/server/database";
import type { Db } from "@/server/chat";
import { HttpError, provisionIdentity, requireLocalUser } from "@/server/auth-session";
import { coarseRole } from "@/server/administration";
import { getLocalAuth } from "@/lib/local-auth/server";
import { clientIpForRateLimit } from "@/lib/local-auth/client-ip";
import { countAttempt } from "@/server/rate-limit";
import { breachCheckEnabled, isBreachedPassword } from "@/lib/local-auth/breached-passwords";
import { activateInvitedUser, ProvisioningRefused } from "@/lib/identity/provision";
import { ensureCompanyTenant, userAdminFor } from "./provision";
import { recordSecurityEvent } from "./events";

type Invite = { id: string; organization_id: string; email: string; role_id: string; kind?: string };

/**
 * The invitation steps when Identity Platform is the provider. "view" never says whether an account exists. "activate" creates the
 * sign-in in the company's tenant; the person then signs in, enrols an authenticator, and "accept" joins them to the company.
 */
export async function handleIdentityInvitation(request: Request, body: { action: "view" | "activate" | "accept"; token: string; name?: string; password?: string }, invite: Invite, organization: { name: string | null }) {
  const db = database() as unknown as Db;
  const hash = createHash("sha256").update(body.token).digest("hex");
  const headers = { "Cache-Control": "no-store" };
  if (body.action === "view") return Response.json({ result: { organization: organization.name ?? "Vardren", email: invite.email, role: invite.role_id } }, { headers });
  if (body.action === "activate") {
    const { database: local } = await getLocalAuth();
    const ip = createHash("sha256").update(clientIpForRateLimit(request.headers)).digest("hex").slice(0, 32);
    if (await countAttempt(local, "invite-activate:" + hash, 3600_000) > 8 || await countAttempt(local, "invite-activate-ip:" + ip, 3600_000) > 20) throw new HttpError(429, "Too many attempts. Please try again later.");
    if (!body.name || !body.password) throw new HttpError(400, "Enter your name and choose a password of at least 12 characters.");
    const tenantId = await ensureCompanyTenant(invite.organization_id);
    const appUserId = randomUUID();
    try {
      await activateInvitedUser({
        users: {
          async getUserByEmail(email) { try { const user = await userAdminFor(tenantId).getUserByEmail(email); return { uid: user.uid }; } catch (error) { if ((error as { code?: string }).code === "auth/user-not-found") return null; throw error; } },
          async createUser(properties) { const user = await userAdminFor(tenantId).createUser(properties); return { uid: user.uid }; },
          async deleteUser(uid) { await userAdminFor(tenantId).deleteUser(uid); },
        },
        async isLinked(uid) { const { data } = await db.from("user_identities").select("id").eq("provider", "identity-platform").eq("tenant_id", tenantId).eq("provider_uid", uid).maybeSingle(); return Boolean(data); },
        async link(uid) {
          await provisionIdentity({ id: appUserId, name: body.name as string });
          const { error } = await db.from("user_identities").insert({ app_user_id: appUserId, provider: "identity-platform", tenant_id: tenantId, provider_uid: uid, status: "linked", linked_at: new Date().toISOString() });
          if (error) {
            await db.from("profiles").delete().eq("id", appUserId);
            await db.from("app_users").delete().eq("id", appUserId);
            throw new Error("The sign-in could not be linked.");
          }
        },
        isBreached: breachCheckEnabled() ? (password) => isBreachedPassword(password) : undefined,
      }, { email: invite.email, name: body.name, password: body.password });
    } catch (error) {
      if (error instanceof ProvisioningRefused) throw new HttpError(error.code === "ACCOUNT_EXISTS" ? 409 : 400, error.message, { code: error.code });
      throw error;
    }
    await recordSecurityEvent({ type: "account.activated", outcome: "success", subjectUserId: appUserId, organizationId: invite.organization_id });
    return Response.json({ result: { created: true } }, { headers });
  }
  const { user, organizationId } = await requireLocalUser(request.headers);
  if (organizationId !== invite.organization_id) throw new HttpError(403, "Sign in to the company that invited you.");
  if (user.email.toLowerCase() !== invite.email.toLowerCase()) throw new HttpError(403, "Sign in using the invited email address.");
  const { data, error } = await db.rpc("accept_organization_invite", { p_token_hash: hash, p_user_id: user.id, p_email: user.email, p_role: coarseRole(invite.role_id) });
  if (error) throw new HttpError(409, "The invitation could not be accepted. Refresh and retry.");
  if (invite.kind === "owner") await db.from("organization_accounts").update({ owner_activated_at: new Date().toISOString() }).eq("organization_id", invite.organization_id).is("owner_activated_at", null);
  await recordSecurityEvent({ type: "invitation.accepted", outcome: "success", actorUserId: user.id, subjectUserId: user.id, organizationId: invite.organization_id });
  return Response.json({ result: data }, { headers });
}
