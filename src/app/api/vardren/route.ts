import { z, ZodError } from "zod";
import { requireLocalUser, verifySameOrigin, HttpError } from "@/server/auth-session";
import { workspaceAction } from "@/server/workspace";
import { context } from "@/server/context";
import { evidenceAction } from "@/server/evidence";
import { issueRecoveryCodes, rotateRecoveryCodes, recoverAccount } from "@/server/recovery";
import { readLimitedBody } from "@/server/http";
import { administration } from "@/server/administration";
import { onboardingAction } from "@/server/onboarding";

const envelope = z.object({ action: z.string().max(100), organizationId: z.uuid().optional(), expectedUserId:z.uuid().optional(), input: z.unknown() });

function failureDetail(error: unknown) {
  if (!(error instanceof Error)) return "Unknown server error";
  const extra = error as Error & { code?: unknown; details?: unknown; hint?: unknown };
  const parts = [error.message];
  if (typeof extra.code === "string" && extra.code) parts.push(`code=${extra.code}`);
  if (typeof extra.details === "string" && extra.details) parts.push(`details=${extra.details}`);
  if (typeof extra.hint === "string" && extra.hint) parts.push(`hint=${extra.hint}`);
  // Never print connection strings or credentials that a driver may echo back.
  return parts.join(" | ").replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "postgres://[redacted]").slice(0, 800);
}

export async function POST(request: Request) {
  let action = "unknown";
  try {
    verifySameOrigin(request);
    const raw = await readLimitedBody(request, 4 * 1024 * 1024);
    const parsed = envelope.parse(JSON.parse(new TextDecoder().decode(raw)));
    const { organizationId, expectedUserId, input } = parsed;
    action = parsed.action;
    if(expectedUserId&&(await requireLocalUser(request.headers)).user.id!==expectedUserId)throw new HttpError(403,"These pending records belong to another account.");
    let result: unknown;
    if (action === "session.recover") {
      const data = z.object({ email: z.email().max(254), code: z.string().min(16).max(100), password: z.string().min(12).max(128) }).parse(input);
      await recoverAccount(data.email, data.code, data.password);
      result = null;
    } else if (action === "session.rotateRecoveryCodes") {
      const session=await requireLocalUser(request.headers);
      const {password}=z.object({password:z.string().min(1).max(128)}).parse(input);
      result=await rotateRecoveryCodes(session.user.id,password);
    } else if (action === "session.recoveryCodes") {
      const session = await requireLocalUser(request.headers);
      if (Date.now() - new Date(session.session.createdAt).getTime() > 15 * 60_000) throw new HttpError(403, "Sign in again to create recovery codes.");
      result = await issueRecoveryCodes(session.user.id);
    } else if(action.startsWith("admin.")){
      const ctx=await context(request.headers,organizationId);
      result=await administration(ctx,action,input);
    } else if (action.startsWith("onboarding.")) {
      const ctx = await context(request.headers, organizationId);
      result = await onboardingAction(ctx, action, input);
    } else if (action.startsWith("evidence.")) {
      const ctx = await context(request.headers, organizationId);
      result = await evidenceAction(ctx, action, input);
    } else result = await workspaceAction(request.headers, action, input, organizationId);
    return Response.json({ result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({ error: "Invalid request. Check the supplied values." }, { status:400, headers:{"Cache-Control":"no-store"} });
    if (error instanceof HttpError) return Response.json({ error:error.message, details:error.details },{ status:error.status,headers:{"Cache-Control":"no-store"} });
    console.error(`Vardren request failed [${action}]`, failureDetail(error));
    return Response.json({error:"This operation could not be completed. Please retry."},{status:500,headers:{"Cache-Control":"no-store"}});
  }
}
