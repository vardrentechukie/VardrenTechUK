import "server-only";
import { z } from "zod";
import { requireStepUp } from "./secure-access";
import { requireCapability, audit, type Context } from "./context";
import { HttpError } from "./auth-session";
import { dbOf, fail, type Db } from "./chat";
import type { PublicBrand } from "./brand-types";
import type { EmailBrand } from "./email";
import {
  brandConfigSchema, brandProblems, defaultBrand, enforceEntitlements, entitlementsFor, plans, referenceFormatSchema, referenceTemplateProblem,
  type BrandConfig, type Plan,
} from "@/domain/brand";

/**
 * Tenant branding. Everything here is presentation: nothing in this file grants or removes access to data,
 * and every read and write is scoped to the organisation the server resolved from the session (or, before
 * sign-in, from a slug), never from an organisation id supplied by the browser.
 */
type VersionRow = { id: string; version: number; status: "draft" | "published" | "archived"; config: unknown; note: string | null; created_at: string; updated_at: string; published_at: string | null; published_by: string | null };

export async function planFor(db: Db, organizationId: string): Promise<Plan> {
  const { data } = await db.from("tenant_entitlements").select("plan").eq("organization_id", organizationId).maybeSingle();
  const plan = (data as { plan: string } | null)?.plan;
  return (plans as readonly string[]).includes(plan ?? "") ? (plan as Plan) : "standard";
}

const parseConfig = (value: unknown): BrandConfig => { const parsed = brandConfigSchema.safeParse(value); return parsed.success ? parsed.data : defaultBrand; };
export const assetUrl = (id: string, slug: string) => (id ? `/api/brand/asset?id=${id}&org=${encodeURIComponent(slug)}` : "");

/** What the browser needs to draw a brand: no internal ids except asset links, nothing about people. */
export type { PublicBrand };
export function presentBrand(config: BrandConfig, version: number, plan: Plan, slug: string): PublicBrand {
  const safe = enforceEntitlements(config, plan).config; // re-applied at read time, so a plan change takes effect without republishing
  return {
    version, plan, appName: safe.appName, tagline: safe.tagline, colours: safe.colours, font: safe.font,
    logos: { light: assetUrl(safe.logos.light, slug), dark: assetUrl(safe.logos.dark, slug), icon: assetUrl(safe.logos.icon, slug), favicon: assetUrl(safe.logos.favicon, slug) },
    login: safe.login, showPoweredByVardren: safe.showPoweredByVardren, support: safe.support, legal: safe.legal, labels: safe.labels, documents: safe.documents, emails: safe.emails,
    client: { ...safe.client, logo: assetUrl(safe.client.logo, slug) },
  };
}
/** The company's look for outgoing email. Only what an email needs; never throws, so a branding problem cannot stop a notification. */
export async function emailBrandFor(ctx: Context): Promise<EmailBrand> {
  const fallback: EmailBrand = { organizationName: ctx.organization.name };
  try {
    const slug = (ctx.organization as { slug?: string }).slug ?? "";
    const brand = await publishedBrand(dbOf(ctx), ctx.organization.id, slug);
    if (!brand) return fallback;
    return {
      organizationName: brand.appName && brand.plan !== "standard" ? brand.appName : ctx.organization.name,
      logoUrl: brand.logos.light || brand.logos.icon || null,
      primary: brand.colours.primary,
      footer: brand.emails?.footer || null,
      poweredBy: brand.showPoweredByVardren,
    };
  } catch { return fallback; }
}
export async function publishedBrand(db: Db, organizationId: string, slug: string): Promise<PublicBrand | null> {
  const { data } = await db.from("tenant_brand_versions").select("version,config").eq("organization_id", organizationId).eq("status", "published").maybeSingle();
  const row = data as { version: number; config: unknown } | null;
  if (!row) return null;
  return presentBrand(parseConfig(row.config), row.version, await planFor(db, organizationId), slug);
}
/** The slice that is safe to show before anyone has signed in: look and wording only, never contact people or internal links. */
export const publicSubset = (brand: PublicBrand) => ({ ...brand, client: undefined, emails: undefined, documents: undefined });

async function recordAudit(ctx: Context, action: string, detail: Record<string, unknown> = {}) {
  const { error } = await dbOf(ctx).from("tenant_brand_audit").insert({ organization_id: ctx.organization.id, actor_id: ctx.user.id, action, detail });
  fail(error, "The branding change could not be recorded.");
  await audit(ctx, "Branding: " + action, "branding", ctx.organization.id);
}

async function assertAssets(ctx: Context, config: BrandConfig) {
  const ids = [...Object.values(config.logos), config.client.logo].filter(Boolean);
  if (!ids.length) return;
  const { data, error } = await dbOf(ctx).from("tenant_brand_assets").select("id").eq("organization_id", ctx.organization.id).in("id", ids);
  fail(error);
  const known = new Set(((data as { id: string }[] | null) ?? []).map((row) => row.id));
  if (ids.some((id) => !known.has(id))) throw new HttpError(400, "A logo you chose is not available. Upload it again.");
}

const idOnly = z.object({ id: z.uuid() });

export async function brandAction(ctx: Context, action: string, input: unknown): Promise<unknown> {
  const db = dbOf(ctx);
  switch (action) {
    case "brand.get": {
      // Any signed-in member: the published look of their own organisation.
      return { slug: ctx.organization.slug, brand: await publishedBrand(db, ctx.organization.id, ctx.organization.slug), entitlements: entitlementsFor(await planFor(db, ctx.organization.id)) };
    }
    case "brand.admin": {
      requireCapability(ctx, "admin");
      const plan = await planFor(db, ctx.organization.id);
      const [versions, audits, formats, assets] = await Promise.all([
        db.from("tenant_brand_versions").select("id,version,status,config,note,created_at,updated_at,published_at,published_by").eq("organization_id", ctx.organization.id).order("version", { ascending: false }).limit(50),
        db.from("tenant_brand_audit").select("action,detail,at,actor_id").eq("organization_id", ctx.organization.id).order("at", { ascending: false }).limit(30),
        db.from("tenant_reference_formats").select("id,record_type,version,template,sequence_length,org_code,active,created_at").eq("organization_id", ctx.organization.id).order("created_at", { ascending: false }).limit(60),
        db.from("tenant_brand_assets").select("id,kind,content_type,size,width,height,created_at").eq("organization_id", ctx.organization.id).order("created_at", { ascending: false }).limit(40),
      ]);
      fail(versions.error); fail(audits.error); fail(formats.error); fail(assets.error);
      const rows = (versions.data as VersionRow[] | null) ?? [];
      const slug = ctx.organization.slug;
      return {
        plan, entitlements: entitlementsFor(plan),
        draft: rows.find((row) => row.status === "draft") ? { ...rows.find((row) => row.status === "draft")!, config: parseConfig(rows.find((row) => row.status === "draft")!.config) } : null,
        published: rows.find((row) => row.status === "published") ? { ...rows.find((row) => row.status === "published")!, config: parseConfig(rows.find((row) => row.status === "published")!.config) } : null,
        history: rows.map(({ config: _config, ...rest }) => rest),
        audit: audits.data ?? [], formats: formats.data ?? [],
        assets: ((assets.data as { id: string }[] | null) ?? []).map((asset) => ({ ...asset, url: assetUrl(asset.id, slug) })),
      };
    }
    case "brand.saveDraft": {
      requireCapability(ctx, "admin");
      const body = z.object({ config: brandConfigSchema, note: z.string().trim().max(300).optional() }).parse(input);
      const plan = await planFor(db, ctx.organization.id);
      const { config, removed } = enforceEntitlements(body.config, plan);
      await assertAssets(ctx, config);
      const { error } = await db.rpc("brand_save_draft", { p_organization_id: ctx.organization.id, p_config: config, p_actor: ctx.user.id, p_note: body.note ?? null });
      fail(error, "The draft could not be saved. Retry.");
      await recordAudit(ctx, "Draft saved");
      return { config, removed, problems: brandProblems(config) };
    }
    case "brand.discardDraft": {
      requireCapability(ctx, "admin");
      const { error } = await db.from("tenant_brand_versions").delete().eq("organization_id", ctx.organization.id).eq("status", "draft");
      fail(error); await recordAudit(ctx, "Draft discarded"); return { ok: true };
    }
    case "brand.publish": {
      requireCapability(ctx, "admin");
      await requireStepUp(ctx.user.id, ctx.sessionId);
      const { data } = await db.from("tenant_brand_versions").select("config").eq("organization_id", ctx.organization.id).eq("status", "draft").maybeSingle();
      if (!data) throw new HttpError(400, "There is no draft to publish.");
      const plan = await planFor(db, ctx.organization.id);
      const config = enforceEntitlements(parseConfig((data as { config: unknown }).config), plan).config;
      const problems = brandProblems(config);
      if (problems.length) throw new HttpError(400, problems[0]);
      await assertAssets(ctx, config);
      const { data: version, error } = await db.rpc("brand_publish", { p_organization_id: ctx.organization.id, p_actor: ctx.user.id });
      fail(error, "The draft could not be published. Retry.");
      await recordAudit(ctx, "Published", { version });
      return { version };
    }
    case "brand.rollback": {
      requireCapability(ctx, "admin");
      await requireStepUp(ctx.user.id, ctx.sessionId);
      const body = idOnly.parse(input);
      const { data: version, error } = await db.rpc("brand_rollback", { p_organization_id: ctx.organization.id, p_target: body.id, p_actor: ctx.user.id });
      fail(error, "That version could not be restored.");
      await recordAudit(ctx, "Rolled back", { target: body.id, version });
      return { version };
    }
    case "brand.saveReferenceFormat": {
      requireCapability(ctx, "admin");
      await requireStepUp(ctx.user.id, ctx.sessionId);
      if (!entitlementsFor(await planFor(db, ctx.organization.id)).referenceFormats) throw new HttpError(403, "Custom reference formats are not included in this plan.");
      const body = referenceFormatSchema.parse(input);
      const problem = referenceTemplateProblem(body.template);
      if (problem) throw new HttpError(400, problem);
      const { data: current } = await db.from("tenant_reference_formats").select("version").eq("organization_id", ctx.organization.id).eq("record_type", body.recordType).order("version", { ascending: false }).limit(1).maybeSingle();
      const next = ((current as { version: number } | null)?.version ?? 0) + 1;
      // Old formats are kept for history. They stop applying to new records; every reference already issued stays exactly as it was.
      const { error: retire } = await db.from("tenant_reference_formats").update({ active: false }).eq("organization_id", ctx.organization.id).eq("record_type", body.recordType).eq("active", true);
      fail(retire);
      const { error } = await db.from("tenant_reference_formats").insert({ organization_id: ctx.organization.id, record_type: body.recordType, version: next, template: body.template, sequence_length: body.sequenceLength, org_code: body.orgCode || null, created_by: ctx.user.id, active: true });
      fail(error, "That reference format could not be saved. Retry.");
      await recordAudit(ctx, "Reference format changed", { type: body.recordType, template: body.template, version: next });
      return { version: next };
    }
    case "brand.resetReferenceFormat": {
      requireCapability(ctx, "admin");
      await requireStepUp(ctx.user.id, ctx.sessionId);
      const body = z.object({ recordType: z.string().regex(/^([A-Z]{3}|\*)$/) }).parse(input);
      const { error } = await db.from("tenant_reference_formats").update({ active: false }).eq("organization_id", ctx.organization.id).eq("record_type", body.recordType).eq("active", true);
      fail(error); await recordAudit(ctx, "Reference format reset", { type: body.recordType }); return { ok: true };
    }
    default: throw new HttpError(404, "Unknown branding action.");
  }
}
