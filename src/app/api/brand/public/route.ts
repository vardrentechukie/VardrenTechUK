import { z } from "zod";
import { createHash } from "node:crypto";
import { database } from "@/server/database";
import { HttpError } from "@/server/auth-session";
import { getLocalAuth } from "@/lib/local-auth/server";
import { clientIpForRateLimit } from "@/lib/local-auth/client-ip";
import { countAttempt } from "@/server/rate-limit";
import { publishedBrand, publicSubset } from "@/server/brand";
import type { Db } from "@/server/chat";

/**
 * Branding for the sign-in and PIN screens, which appear before anyone is identified. The organisation is looked up on the
 * server from its public slug; the response is only the published look and wording, never people, locations, ids or records.
 * An unknown slug and an organisation with no published brand look identical, so the endpoint cannot list tenants.
 */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "public, max-age=60, stale-while-revalidate=600" };
  try {
    const slug = z.string().regex(/^[a-z0-9-]{2,63}$/).safeParse(new URL(request.url).searchParams.get("org"));
    if (!slug.success) return Response.json({ brand: null }, { headers });
    const { database: limits } = await getLocalAuth();
    const visitor = createHash("sha256").update(clientIpForRateLimit(request.headers)).digest("hex").slice(0, 24);
    if (await countAttempt(limits, "brand-public:" + visitor, 60_000) > 120) throw new HttpError(429, "Too many requests.");
    const db = database() as unknown as Db;
    const { data } = await db.from("organizations").select("id,slug").eq("slug", slug.data).maybeSingle();
    const org = data as { id: string; slug: string } | null;
    if (!org) return Response.json({ brand: null }, { headers });
    const brand = await publishedBrand(db, org.id, org.slug);
    return Response.json({ brand: brand ? publicSubset(brand) : null }, { headers });
  } catch (error) {
    return Response.json({ brand: null }, { status: error instanceof HttpError ? error.status : 200, headers: { "Cache-Control": "no-store" } });
  }
}
