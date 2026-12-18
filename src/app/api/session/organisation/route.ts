import { z, ZodError } from "zod";
import { HttpError, verifySameOrigin } from "@/server/auth-session";
import { organizations } from "@/server/context";
import { readLimitedBody } from "@/server/http";
import { ORGANISATION_COOKIE } from "@/server/company-session";

const body = z.object({ organizationId: z.uuid() });
const attributes = () => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" });
const headers = { "Cache-Control": "no-store" };

/** Remembers which of the signed-in person's organisations is active, so server-rendered pages open the right company. Membership is verified here. */
export async function POST(request: Request) {
  try {
    verifySameOrigin(request);
    const { organizationId } = body.parse(JSON.parse(new TextDecoder().decode(await readLimitedBody(request, 2048))));
    const available = await organizations(request.headers);
    if (!available.some((item) => item.id === organizationId)) throw new HttpError(403, "You do not belong to this organization.");
    const response = Response.json({ ok: true }, { headers });
    response.headers.append("Set-Cookie", `${ORGANISATION_COOKIE}=${organizationId}; HttpOnly; SameSite=Lax; Path=/${attributes().secure ? "; Secure" : ""}`);
    return response;
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({ error: "Invalid request." }, { status: 400, headers });
    if (error instanceof HttpError) return Response.json({ error: error.message, details: error.details }, { status: error.status, headers });
    return Response.json({ error: "This operation could not be completed. Please retry." }, { status: 500, headers });
  }
}

/** Signing out forgets the active organisation. */
export async function DELETE(request: Request) {
  try { verifySameOrigin(request); } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Refused." }, { status: 403, headers }); }
  const response = Response.json({ ok: true }, { headers });
  response.headers.append("Set-Cookie", `${ORGANISATION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${attributes().secure ? "; Secure" : ""}`);
  return response;
}
