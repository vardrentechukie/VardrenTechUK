import { z } from "zod";
import { createHash, randomUUID } from "node:crypto";
import { context, requireCapability, audit } from "@/server/context";
import { HttpError, requireLocalUser, verifySameOrigin } from "@/server/auth-session";
import { readUploadRequest, resolveUpload } from "@/server/staged-upload";
import { database } from "@/server/database";
import { dbOf, type Db } from "@/server/chat";
import { imageInfo } from "@/lib/image-size";
import { countAttempt } from "@/server/rate-limit";
import { getLocalAuth } from "@/lib/local-auth/server";
import { clientIpForRateLimit } from "@/lib/local-auth/client-ip";

export const maxDuration = 30;
const MAX_BYTES = 300 * 1024;
const kinds = ["logo-light", "logo-dark", "icon", "favicon", "splash", "client-logo"] as const;

/** Upload a logo. Administrators only. Raster images only (no SVG), checked by their real bytes, never by file name. */
export async function POST(request: Request) {
  try {
    verifySameOrigin(request); await requireLocalUser(request.headers);
    const upload = await readUploadRequest(request, MAX_BYTES + 1024);
    const metadata = z.object({ organizationId: z.uuid().optional(), kind: z.enum(kinds) }).parse(upload.metadata);
    const ctx = await context(request.headers, metadata.organizationId);
    requireCapability(ctx, "admin");
    const file = await resolveUpload(ctx, upload, MAX_BYTES, "logo");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const info = imageInfo(bytes);
    if (!info || bytes.length > MAX_BYTES) throw new HttpError(400, "Use a PNG, JPEG or WebP image up to 300 KB. SVG files are not accepted.");
    if (info.width < 16 || info.height < 16 || info.width > 4096 || info.height > 4096) throw new HttpError(400, "The image must be between 16 and 4096 pixels on each side.");
    const path = `${ctx.organization.id}/brand/${randomUUID()}`;
    const { error: uploadError } = await ctx.db.storage.from("vardren-evidence").upload(path, bytes, { contentType: info.type, upsert: false });
    if (uploadError) throw new HttpError(409, "The logo could not be stored. Retry.");
    const { data, error } = await dbOf(ctx).from("tenant_brand_assets").insert({
      organization_id: ctx.organization.id, kind: metadata.kind, path, sha256: createHash("sha256").update(bytes).digest("hex"), content_type: info.type, size: bytes.length, width: info.width, height: info.height, created_by: ctx.user.id,
    }).select("id").single();
    if (error) { await ctx.db.storage.from("vardren-evidence").remove([path]); throw new HttpError(409, "The logo could not be saved. Retry."); }
    await audit(ctx, "Branding: logo uploaded", "branding", (data as { id: string }).id);
    return Response.json({ result: { id: (data as { id: string }).id, url: `/api/brand/asset?id=${(data as { id: string }).id}&org=${encodeURIComponent(ctx.organization.slug)}`, width: info.width, height: info.height } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof HttpError ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500;
    return Response.json({ error: error instanceof HttpError ? error.message : status === 400 ? "Invalid logo upload." : "The logo could not be uploaded." }, { status, headers: { "Cache-Control": "no-store" } });
  }
}

/**
 * Serve a logo. Anyone may fetch an asset that the organisation has PUBLISHED (the sign-in page needs it), and nothing else:
 * an unpublished draft logo is only visible to a signed-in member of the same organisation. The organisation comes from the
 * asset row itself, so a guessed id from another tenant reveals nothing.
 */
export async function GET(request: Request) {
  const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  try {
    const url = new URL(request.url);
    const id = z.uuid().safeParse(url.searchParams.get("id"));
    if (!id.success) return notFound();
    const { database: limits } = await getLocalAuth();
    const visitor = createHash("sha256").update(clientIpForRateLimit(request.headers)).digest("hex").slice(0, 24);
    if (await countAttempt(limits, "brand-asset:" + visitor, 60_000) > 240) return new Response("Too many requests", { status: 429 });
    const db = database() as unknown as Db;
    const { data } = await db.from("tenant_brand_assets").select("id,organization_id,path,content_type,sha256").eq("id", id.data).maybeSingle();
    const asset = data as { id: string; organization_id: string; path: string; content_type: string; sha256: string } | null;
    if (!asset) return notFound();
    if (!asset.path.startsWith(asset.organization_id + "/brand/") || asset.path.includes("..")) return notFound();
    const { data: versions } = await db.from("tenant_brand_versions").select("config").eq("organization_id", asset.organization_id).eq("status", "published").maybeSingle();
    const config = (versions as { config: { logos?: Record<string, string>; client?: { logo?: string } } } | null)?.config;
    const published = !!config && (Object.values(config.logos ?? {}).includes(asset.id) || config.client?.logo === asset.id);
    if (!published) {
      // Draft preview: the signed-in member must belong to the owning organisation.
      try { const ctx = await context(request.headers, asset.organization_id); if (ctx.organization.id !== asset.organization_id) return notFound(); } catch { return notFound(); }
    }
    const { data: file, error } = await (database() as unknown as { storage: { from(bucket: string): { download(path: string): Promise<{ data: Blob | null; error: unknown }> } } }).storage.from("vardren-evidence").download(asset.path);
    if (error || !file) return notFound();
    return new Response(file, { headers: { "Content-Type": asset.content_type, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": published ? "public, max-age=300, stale-while-revalidate=3600" : "private, no-store", ETag: `"${asset.sha256.slice(0, 32)}"` } });
  } catch { return notFound(); }
}
