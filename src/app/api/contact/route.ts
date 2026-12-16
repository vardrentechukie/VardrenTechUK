import { trustedOrigins } from "@/lib/local-auth/origins";
import { z } from "zod";
import { createHash } from "node:crypto";
import { getLocalAuth } from "@/lib/local-auth/server";
import { clientIpForRateLimit } from "@/lib/local-auth/client-ip";
import { countAttempt } from "@/server/rate-limit";
import { readLimitedBody } from "@/server/http";
import { HttpError } from "@/server/auth-session";
import { sendTemplate } from "@/server/email";
import { modules } from "@/components/marketing/modules";

const moduleSlugs = modules.map((m) => m.slug) as [string, ...string[]];
const countries = { GB: "United Kingdom", IE: "Ireland", both: "United Kingdom and Ireland" } as const;

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  company: z.string().trim().min(2).max(160),
  role: z.string().trim().max(120).optional(),
  size: z.enum(["1-25", "26-100", "101-500", "500+"]).optional(),
  country: z.enum(["GB", "IE", "both"]).optional(),
  interests: z.array(z.enum(moduleSlugs)).max(moduleSlugs.length).optional(),
  message: z.string().trim().max(2000).optional(),
  website: z.string().max(200).optional(), // honeypot: real people leave this empty
});

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  try {
    const origin = request.headers.get("origin");
    const allowed = process.env.BETTER_AUTH_URL ? trustedOrigins(process.env.BETTER_AUTH_URL, process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "") : [new URL(request.url).origin];
    if (!origin || !allowed.includes(origin)) throw new HttpError(403, "This request must come from the Vardren website.");
    const body = schema.parse(JSON.parse(new TextDecoder().decode(await readLimitedBody(request, 20_000))));
    if (body.website) return Response.json({ ok: true }, { headers }); // silently drop bots
    const { database } = await getLocalAuth();
    const client = createHash("sha256").update(clientIpForRateLimit(request.headers)).digest("hex").slice(0, 32);
    if (await countAttempt(database, "contact:" + client, 3600_000) > 5) throw new HttpError(429, "Too many requests. Please try again later.");
    if (await countAttempt(database, "contact:global", 3600_000) > 200) throw new HttpError(429, "We are receiving a lot of requests. Please try again later.");
    const country = body.country ? countries[body.country] : null;
    const interests = body.interests?.length ? [...new Set(body.interests)].map((slug) => modules.find((m) => m.slug === slug)!.name).join(", ") : null;
    await database.run(
      "INSERT INTO vardren_demo_requests(name,email,company,role,company_size,country,interests,message) VALUES(?,?,?,?,?,?,?,?)",
      [body.name, body.email.toLowerCase(), body.company, body.role || null, body.size ?? null, country, interests, body.message || null]);
    // Best effort: the request is already saved, so a failed email never turns this into an error.
    const team = (process.env.DEMO_NOTIFY_EMAILS ?? process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((value) => value.trim()).filter(Boolean).slice(0, 5);
    await Promise.allSettled([
      sendTemplate(body.email, "demoRequestReceived", { name: body.name, company: body.company }, { organizationName: "Vardren", platform: true }),
      ...team.map((to) => sendTemplate(to, "demoRequestInternal", { name: body.name, email: body.email, company: body.company, role: body.role, size: body.size, country, interests, message: body.message }, { organizationName: "Vardren", platform: true })),
    ]);
    return Response.json({ ok: true }, { headers });
  } catch (error) {
    const status = error instanceof HttpError ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500;
    const message = error instanceof HttpError ? error.message : status === 400 ? "Please check the form and try again." : "We could not send your request. Please try again.";
    return Response.json({ error: message }, { status, headers });
  }
}
