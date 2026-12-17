import { createHash } from "node:crypto";
import { z } from "zod";
import { database } from "@/server/database";
import { verifySameOrigin, HttpError } from "@/server/auth-session";
import { readLimitedBody } from "@/server/http";
import { getLocalAuth } from "@/lib/local-auth/server";
import { clientIpForRateLimit } from "@/lib/local-auth/client-ip";
import { countAttempt } from "@/server/rate-limit";

const requestSchema = z.object({
  action:z.enum(["view","respond"]),token:z.string().regex(/^[a-f0-9]{64}$/),
  decision:z.enum(["approve","reject"]).optional(),name:z.string().trim().min(2).max(160).optional(),
  signature:z.string().max(300000).optional(),reason:z.string().max(4000).optional(),
});

const STATEMENT_LINK_LIMIT_PER_HOUR = 60;
const STATEMENT_IP_LIMIT_PER_HOUR = 300;

export async function POST(request: Request) {
  try {
    verifySameOrigin(request);
    const body=requestSchema.parse(JSON.parse(new TextDecoder().decode(await readLimitedBody(request,400000))));
    const tokenHash=createHash("sha256").update(body.token).digest("hex");
    // Per link, so one visitor cannot lock others out; per address as well when the proxy gives a trustworthy one.
    const { database: limits } = await getLocalAuth();
    const ip = clientIpForRateLimit(request.headers);
    if (await countAttempt(limits, "statement-approval:" + tokenHash.slice(0, 16), 3_600_000) > STATEMENT_LINK_LIMIT_PER_HOUR
      || (ip !== "unknown" && await countAttempt(limits, "statement-approval-ip:" + createHash("sha256").update(ip).digest("hex").slice(0, 24), 3_600_000) > STATEMENT_IP_LIMIT_PER_HOUR)) throw new HttpError(429, "Too many attempts. Try again later.");
    const db=database();
    const {data:approval,error}=await db.from("statement_approvals").select("snapshot,snapshot_hash,expires_at,status,responded_at").eq("token_hash",tokenHash).maybeSingle();
    if (error || !approval || approval.status==="revoked" || Date.parse(approval.expires_at)<=Date.now()) throw new HttpError(404,"This link is expired or unavailable. Ask the officer for a new link.");
    if (body.action==="view") {
      const values=approval.snapshot as Record<string,unknown>;
      const witness=(values.witness ?? {}) as Record<string,unknown>;
      return Response.json({status:approval.status,expires:approval.expires_at,text:String(values.text ?? ""),witnessName:[witness.forenames,witness.surname].filter(Boolean).join(" "),hash:approval.snapshot_hash},{headers:{"Cache-Control":"no-store"}});
    }
    if (!body.decision || !body.name) throw new HttpError(400,"Enter your name and choose a response.");
    if (body.decision==="approve" && (!body.signature?.startsWith("data:image/png;base64,iVBOR") || body.signature.length<100)) throw new HttpError(400,"Draw and apply your signature.");
    if (body.decision==="reject" && (!body.reason || body.reason.trim().length<10)) throw new HttpError(400,"Explain what needs correction (at least 10 characters).");
    const {data:state,error:responseError}=await db.rpc("complete_statement_approval",{
      p_token_hash:tokenHash,p_decision:body.decision,p_signer:body.name,
      p_signature:body.decision==="approve" ? body.signature! : undefined,p_reason:body.decision==="reject" ? body.reason : undefined,
    });
    if (responseError) throw new HttpError(409,"This response could not be recorded. The statement may have changed or already been signed.");
    return Response.json({state},{headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    return Response.json({error:error instanceof HttpError ? error.message : "The approval request could not be completed."},{status:error instanceof HttpError ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500,headers:{"Cache-Control":"no-store"}});
  }
}
