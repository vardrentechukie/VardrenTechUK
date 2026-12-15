import { createHash } from "node:crypto";
import { z } from "zod";
import { database } from "@/server/database";
import { verifySameOrigin, HttpError } from "@/server/auth-session";
import { readLimitedBody } from "@/server/http";
import { getLocalAuth } from "@/lib/local-auth/server";
import { clientIpForRateLimit } from "@/lib/local-auth/client-ip";
import { countAttempt } from "@/server/rate-limit";
import { publishedBrand } from "@/server/brand";
import { sendPush } from "@/server/push";
import { audienceOf, hashToken, notifyChannel, presentRows, type Db } from "@/server/chat";
import type { ChatChannelRow, MessageRow } from "@/domain/chat";

/**
 * The client's side of messaging. A client organisation holds one private, revocable link. It sees only messages a supervisor
 * marked as shared, staff appear as "Security team", and nothing here ever returns a staff name, id or mention.
 */
const schema = z.object({
  action: z.enum(["view", "send"]), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), afterSeq: z.number().int().min(0).optional(),
  clientMsgId: z.uuid().optional(), body: z.string().trim().min(1).max(2000).optional(), website: z.string().max(200).optional(),
});
const headers = { "Cache-Control": "no-store" };
const unavailable = () => new HttpError(404, "This link has expired or is no longer available. Ask your security contact for a new one.");

export async function POST(request: Request) {
  try {
    verifySameOrigin(request);
    const body = schema.parse(JSON.parse(new TextDecoder().decode(await readLimitedBody(request, 20_000))));
    const db = database() as unknown as Db;
    const tokenHash = hashToken(body.token);
    const { data: client, error } = await db.from("chat_clients").select("id,organization_id,name,expires_at,revoked_at").eq("token_hash", tokenHash).maybeSingle();
    const found = client as { id: string; organization_id: string; name: string; expires_at: string | null; revoked_at: string | null } | null;
    if (found) { const { data: org } = await db.from("organizations").select("suspended_at").eq("id", found.organization_id).maybeSingle(); if ((org as { suspended_at: string | null } | null)?.suspended_at) throw unavailable(); }
    if (error || !found || found.revoked_at || (found.expires_at && Date.parse(found.expires_at) <= Date.now())) throw unavailable();
    const { data: membership } = await db.from("chat_members").select("channel_id").eq("organization_id", found.organization_id).eq("client_id", found.id).eq("member_kind", "client").is("left_at", null).maybeSingle();
    const channelId = (membership as { channel_id: string } | null)?.channel_id;
    if (!channelId) throw unavailable();
    const { data: channelRow } = await db.from("chat_channels").select("*").eq("organization_id", found.organization_id).eq("id", channelId).maybeSingle();
    const channel = channelRow as ChatChannelRow | null;
    if (!channel || channel.archived_at) throw unavailable();
    const viewer = { kind: "client" as const, id: found.id };

    if (body.action === "send") {
      if (body.website) return Response.json({ ok: true }, { headers });
      if (!body.body || !body.clientMsgId) throw new HttpError(400, "Write your message first.");
      const { database: limits } = await getLocalAuth();
      const visitor = createHash("sha256").update(clientIpForRateLimit(request.headers)).digest("hex").slice(0, 24);
      if (await countAttempt(limits, "client-chat:" + tokenHash.slice(0, 16), 3_600_000) > 60 || await countAttempt(limits, "client-chat-ip:" + visitor, 3_600_000) > 30) throw new HttpError(429, "Too many messages. Try again later.");
      const { data, error: postError } = await db.rpc("chat_post", {
        p_organization_id: found.organization_id, p_channel_id: channel.id, p_sender_kind: "client", p_user_id: null, p_client_id: found.id, p_body: body.body,
        p_kind: "client", p_priority: "normal", p_reply_to: null, p_mentions: [], p_file: null, p_visibility: "shared", p_client_msg_id: body.clientMsgId, p_may_post_restricted: false,
      });
      if (postError) throw new HttpError(409, "Your message was not sent. Try again.");
      const result = data as { seq: number; duplicate: boolean };
      if (!result.duplicate) {
        await notifyChannel(db, found.organization_id, channel, { c: channel.id, s: result.seq }, false);
        try { await sendPush(database(), found.organization_id, await audienceOf(db, found.organization_id, channel), "Client message", false); } catch { /* the app still shows the message */ }
      }
    }

    const query = db.from("chat_messages").select("*").eq("organization_id", found.organization_id).eq("channel_id", channel.id).eq("visibility", "shared");
    const { data: rows, error: loadError } = body.afterSeq !== undefined
      ? await query.gt("seq", body.afterSeq).order("seq", { ascending: true }).limit(200)
      : await query.order("seq", { ascending: false }).limit(100);
    if (loadError) throw new HttpError(500, "Messages could not be loaded.");
    const ordered = ((rows ?? []) as MessageRow[]).sort((a, b) => a.seq - b.seq);
    const { data: organisation } = await db.from("organizations").select("name,slug").eq("id", found.organization_id).maybeSingle();
    const org = organisation as { name: string; slug: string } | null;
    const brand = org ? await publishedBrand(db, found.organization_id, org.slug).catch(() => null) : null;
    // Only the client-facing slice of the brand. Nothing about staff, and nothing that changes which messages are shown.
    const branding = brand && (brand.client.name || brand.client.logo || brand.client.primary || brand.client.message || brand.appName)
      ? { name: brand.client.name || brand.appName, logo: brand.client.logo || brand.logos.light, primary: brand.client.primary || brand.colours.primary, message: brand.client.message, poweredBy: brand.showPoweredByVardren } : null;
    return Response.json({
      branding, organisation: brand?.client.name || (organisation as { name: string } | null)?.name || "Your security provider", client: found.name, expires: found.expires_at,
      messages: await presentRows(db, viewer, ordered),
    }, { headers });
  } catch (error) {
    const status = error instanceof HttpError ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500;
    return Response.json({ error: error instanceof HttpError ? error.message : status === 400 ? "That request was not valid." : "Something went wrong. Try again." }, { status, headers });
  }
}
