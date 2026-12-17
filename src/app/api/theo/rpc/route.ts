import { z } from "zod";
import { verifySameOrigin } from "@/server/auth-session";
import { context, requireCapability } from "@/server/context";
import { readLimitedBody } from "@/server/http";
import { decideProposal } from "@/server/theo/actions";
import { conversationView } from "@/server/theo/engine";
import { theoError } from "@/server/theo/http";
import { archiveConversation, listConversations } from "@/server/theo/store";
import type { Db } from "@/server/chat";
import { HttpError } from "@/server/auth-session";

const envelope = z.object({ action: z.enum(["conversations", "conversation", "archive", "decide"]), organizationId: z.uuid().optional(), input: z.unknown() });
const idOnly = z.object({ id: z.uuid() }).strict();
const decision = z.object({ actionId: z.uuid(), decision: z.enum(["approve", "reject"]) }).strict();

/** Reading and managing Theo conversations, and deciding Theo's proposals. The organisation always comes from the signed-in session. */
export async function POST(request: Request) {
  try {
    verifySameOrigin(request);
    const raw = await readLimitedBody(request, 16 * 1024);
    const { action, organizationId, input } = envelope.parse(JSON.parse(new TextDecoder().decode(raw)));
    const ctx = await context(request.headers, organizationId);
    requireCapability(ctx, "ai.theo");
    const db = ctx.db as unknown as Db;
    let result: unknown;
    if (action === "conversations") result = { conversations: await listConversations(db, ctx.organization.id, ctx.user.id) };
    else if (action === "conversation") result = await conversationView(ctx, idOnly.parse(input).id);
    else if (action === "archive") { if (!(await archiveConversation(db, ctx.organization.id, ctx.user.id, idOnly.parse(input).id))) throw new HttpError(404, "Not found."); result = { archived: true }; }
    else result = await decideProposal(ctx, decision.parse(input));
    return Response.json({ result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return theoError(error);
  }
}
