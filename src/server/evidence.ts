import "server-only";
import {notifyOrganization} from "./notifications";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { Evidence } from "@/services/mock/data/ops";
import { requireCapability, requireApproval, can, type Context } from "./context";
import { HttpError } from "./auth-session";
import { matchesDeclaredType } from "@/domain/file-signature";

type Row = Database["public"]["Tables"]["evidence_items"]["Row"];
const reference = z.string().min(2).max(160);
const retention = (ctx:Context,categories:string[]) => `Review after ${categories.length?ctx.settings.retention.taggedEvidenceDays:ctx.settings.retention.untaggedEvidenceDays} days; no automatic deletion`;

export function evidenceFrom(row: Row, custody: Evidence["custody"] = [], shares: Evidence["shares"] = []): Evidence {
  const metadata = row.metadata as Record<string, string>;
  return { id: row.id, ref: row.reference, title: row.title, kind: row.kind as Evidence["kind"], copy: row.copy_type as Evidence["copy"],
    incident: metadata.incident_ref ?? "", owner: metadata.owner_name, recordedOn: row.created_at, duration: metadata.duration,
    size: (row.size_bytes / 1e6).toFixed(1) + " MB", hash: row.sha256 ?? undefined, categories: row.categories,
    retention: row.retention ?? undefined, derivedFrom: metadata.derived_from, origin: "Vardren app", status: "Stored", custody, shares,
    disclosure: shares.some((share) => !share.pending && !share.revoked) ? "disclosed" : shares.length ? "requested" : "not-disclosed" };
}

export function assertEvidenceAccess(ctx: Context, item: Row) {
  requireCapability(ctx, "evidence");
  if(ctx.frontline&&item.owner_id!==ctx.user.id)throw new HttpError(404,"Evidence item not found.");
  if(ctx.settings.disabledApps.includes("evidence"))throw new HttpError(403,"Evidence is disabled.");
  if(item.site_id&&!ctx.sites.some((site)=>site.id===item.site_id))throw new HttpError(403,"This site is restricted.");
  if (item.categories.includes("Medical") && !can(ctx, "medical.firstaid") && !can(ctx, "medical.clinical")) throw new HttpError(403,"This evidence contains restricted medical information.");
}

export async function evidenceRow(ctx: Context, ref: string) {
  requireCapability(ctx, "evidence");
  if(ctx.settings.disabledApps.includes("evidence"))throw new HttpError(403,"Evidence is disabled.");
  const { data, error } = await ctx.db.from("evidence_items").select("*").eq("organization_id",ctx.organization.id).eq("reference",reference.parse(ref)).maybeSingle();
  if (error) throw new Error("Could not load this evidence item.");
  if (!data) throw new HttpError(404,"Evidence item not found.");
  assertEvidenceAccess(ctx,data);
  return data;
}

export async function custody(ctx: Context, item: Row, action: string) {
  const { error } = await ctx.db.from("evidence_custody_events").insert({ organization_id:ctx.organization.id,evidence_id:item.id,actor_id:ctx.user.id,action });
  if (error) throw new Error("The custody event could not be saved.");
}

export async function evidenceList(ctx: Context) {
  requireCapability(ctx,"evidence");
  if(ctx.settings.disabledApps.includes("evidence"))throw new HttpError(403,"Evidence is disabled.");
  // Every item, in stable pages: a single capped query would hide the oldest items once a company passes 1000.
  const data: Row[] = [];
  for (let page = 0; ; page += 1) {
    const { data: batch, error } = await ctx.db.from("evidence_items").select("*").eq("organization_id",ctx.organization.id).order("created_at",{ascending:false}).order("id").range(page * 500, page * 500 + 499);
    if (error) throw new Error("Could not load evidence.");
    data.push(...((batch ?? []) as Row[]));
    if ((batch ?? []).length < 500) break;
    if (page >= 100) throw new Error("There is too much evidence to list at once.");
  }
  return data.filter((row) => (!ctx.frontline||row.owner_id===ctx.user.id)&&(!row.site_id||ctx.sites.some((site)=>site.id===row.site_id))&&(!row.categories.includes("Medical") || can(ctx,"medical.firstaid") || can(ctx,"medical.clinical"))).map((row) => evidenceFrom(row));
}

export async function createEvidence(ctx: Context, input: { file: File; title: string; kind: Evidence["kind"]; siteId: string; incident?: string; categories: string[]; source?:"external-link"; derivedFrom?: string; processing?: string[] }) {
  requireCapability(ctx,"evidence");
  if(ctx.settings.disabledApps.includes("evidence"))throw new HttpError(403,"Evidence is disabled.");
  const { file } = input;
  if (!ctx.sites.some((site) => site.id === input.siteId)) throw new HttpError(403,"Choose a site in your organization.");
  if (file.size < 1 || file.size > 50 * 1024 * 1024) throw new HttpError(413,"Choose a file between 1 byte and 50 MB.");
  if (!/^(image\/(jpeg|png|webp|gif|bmp)|video\/(mp4|webm|quicktime)|audio\/(mpeg|wav|ogg|webm|x-wav)|application\/pdf|text\/plain)$/.test(file.type)) throw new HttpError(400,"This file type is not supported.");
  if (input.categories.includes("Medical") && !can(ctx,"medical.firstaid") && !can(ctx,"medical.clinical")) throw new HttpError(403,"Medical evidence permission is required.");
  if (input.derivedFrom) await evidenceRow(ctx,input.derivedFrom);
  let incidentId: string | null = null;
  if (input.incident) {
    const { data } = await ctx.db.from("incidents").select("id,category,reported_by,site_id").eq("organization_id",ctx.organization.id).eq("reference",input.incident).maybeSingle();
    if (!data || (ctx.frontline&&data.reported_by!==ctx.user.id) || !ctx.sites.some((site)=>site.id===data.site_id) || (ctx.settings.restrictedCategories.includes(data.category) && data.reported_by !== ctx.user.id && !can(ctx,"ops.supervise"))) throw new HttpError(404,"Incident reference not found.");
    incidentId = data.id;
  }
  const path = ctx.organization.id + "/" + ctx.user.id + "/" + crypto.randomUUID() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!matchesDeclaredType(bytes, file.type)) throw new HttpError(400,"The file contents do not match its type, so it was not stored.");
  const hash = createHash("sha256").update(bytes).digest("hex");
  const { error: uploadError } = await ctx.db.storage.from("vardren-evidence").upload(path, bytes,{ contentType:file.type,upsert:false });
  if (uploadError) throw new Error("The original file could not be uploaded.");
  const ref = "EVD-" + randomBytes(6).toString("hex").toUpperCase();
  const { data: row, error } = await ctx.db.from("evidence_items").insert({
    organization_id:ctx.organization.id,site_id:input.siteId,owner_id:ctx.user.id,reference:ref,
    title:input.title,kind:input.kind,copy_type:input.derivedFrom ? "working" : "original",sha256:hash,size_bytes:file.size,
    incident_id:incidentId,storage_path:path,categories:input.categories,retention:retention(ctx,input.categories),
    metadata:{ owner_name:ctx.officer.name,incident_ref:input.incident ?? "",content_type:file.type, ...(input.source ? {import_method:input.source} : {}),
      ...(input.derivedFrom ? { derived_from:input.derivedFrom,processing:input.processing,review_required:true } : {}) } as NonNullable<Json>,
  }).select("*").single();
  if (error || !row) {
    await ctx.db.storage.from("vardren-evidence").remove([path]);
    throw new Error("The evidence record could not be saved.");
  }
  const action=input.derivedFrom ? "Processed working copy created from " + input.derivedFrom + "; review required before disclosure" : input.source === "external-link" ? "Officer imported a file using an external download link; SHA-256 " + hash : "Original uploaded; SHA-256 " + hash;
  await custody(ctx,row,action);
  return evidenceFrom(row,[{at:row.created_at,who:ctx.officer.name,action}]);
}

export async function evidenceAction(ctx: Context, action: string, input: unknown): Promise<unknown> {
  if (action === "evidence.recent") return evidenceList(ctx);
  const body = z.object({ ref:reference }).passthrough().parse(input);
  let item: Row;
  try { item = await evidenceRow(ctx,body.ref); }
  catch (error) { if (action === "evidence.get" && error instanceof HttpError && error.status===404) return null; throw error; }
  switch (action) {
    case "evidence.get": {
      const [{data:events,error:eventsError},{data:shares,error:shareError}] = await Promise.all([
        ctx.db.from("evidence_custody_events").select("occurred_at,actor_id,action").eq("organization_id",ctx.organization.id).eq("evidence_id",item.id).order("occurred_at"),
        ctx.db.from("evidence_shares").select("*").eq("organization_id",ctx.organization.id).eq("evidence_id",item.id).order("created_at",{ascending:false}),
      ]);
      if (eventsError || shareError) throw new Error("Could not load evidence history.");
      return evidenceFrom(item,(events ?? []).map((event) => ({at:event.occurred_at,who:event.actor_id===ctx.user.id ? ctx.officer.name : "Vardren user",action:event.action})),
        (shares ?? []).map((share) => ({id:share.id,to:share.recipient,force:share.police_force,policeRef:share.police_reference ?? undefined,at:share.created_at,by:"Vardren officer",expires:share.expires_at,download:share.allow_download,copyRef:item.reference,revoked:Boolean(share.revoked_at),pending:!share.approved_by})));
    }
    case "evidence.recordAction": await custody(ctx,item,"Officer note: " + z.string().min(2).max(2000).parse(body.action)); return null;
    case "evidence.previewUrl": {
      if (!item.storage_path) throw new HttpError(404,"This item has no uploaded file.");
      if (!item.storage_path.startsWith(ctx.organization.id + "/") || item.storage_path.includes("..")) throw new HttpError(404,"This item has no uploaded file.");
      const {data,error}=await ctx.db.storage.from("vardren-evidence").createSignedUrl(item.storage_path,300);
      if (error || !data) throw new Error("Could not open the evidence file.");
      await custody(ctx,item,"Original file opened"); return data.signedUrl;
    }
    case "evidence.verifyIntegrity": {
      if (!item.storage_path || !item.sha256) throw new HttpError(404,"No original file and hash are available.");
      if (!item.storage_path.startsWith(ctx.organization.id + "/") || item.storage_path.includes("..")) throw new HttpError(404,"No original file and hash are available.");
      const {data,error}=await ctx.db.storage.from("vardren-evidence").download(item.storage_path);
      if (error || !data) throw new Error("Could not download the original file for verification.");
      const hash=createHash("sha256").update(Buffer.from(await data.arrayBuffer())).digest("hex");
      await custody(ctx,item,hash===item.sha256 ? "Integrity verified: downloaded SHA-256 matches" : "INTEGRITY FAILURE: SHA-256 mismatch");
      if (hash!==item.sha256) throw new HttpError(409,"The original file does not match its stored hash.");
      return null;
    }
    case "evidence.tag": {
      if (item.owner_id!==ctx.user.id && !can(ctx,"ops.supervise")) throw new HttpError(403,"Only the owner or a supervisor can retag this item.");
      const tags=z.object({incident:reference,categories:z.array(z.string().min(1).max(80)).max(20)}).parse(body);
      if (tags.categories.includes("Medical") && !can(ctx,"medical.firstaid") && !can(ctx,"medical.clinical")) throw new HttpError(403,"Medical evidence permission is required.");
      const {data:incident}=await ctx.db.from("incidents").select("id,category,reported_by,site_id").eq("organization_id",ctx.organization.id).eq("reference",tags.incident).maybeSingle();
      if (!incident || (ctx.frontline&&incident.reported_by!==ctx.user.id) || !ctx.sites.some((site)=>site.id===incident.site_id) || (ctx.settings.restrictedCategories.includes(incident.category) && incident.reported_by!==ctx.user.id && !can(ctx,"ops.supervise"))) throw new HttpError(404,"Incident reference not found.");
      const {data,error}=await ctx.db.from("evidence_items").update({incident_id:incident.id,categories:tags.categories,retention:retention(ctx,tags.categories),metadata:{...(item.metadata as object),incident_ref:tags.incident}}).eq("id",item.id).eq("organization_id",ctx.organization.id).select("*").single();
      if (error || !data) throw new Error("Could not tag evidence.");
      await custody(ctx,item,"Tagged to " + tags.incident); return evidenceFrom(data);
    }
    case "evidence.share": {
      const request=z.object({to:z.string().trim().min(2).max(300),force:z.string().min(2).max(120),policeRef:z.string().max(160).optional(),days:z.number().int().min(1).max(30),download:z.boolean(),approved:z.boolean().default(false),reviewed:z.boolean().default(false)}).parse(body);
      if(request.days>ctx.settings.approvals.evidenceMaxDays)throw new HttpError(400,"The requested expiry exceeds this organization’s sharing policy.");
      if (request.approved) requireApproval(ctx,"evidence");
      if(request.approved&&item.copy_type==="working"&&!request.reviewed)throw new HttpError(400,"Review the complete working copy and confirm it is ready before disclosure.");
      if (!item.storage_path) throw new HttpError(400,"Upload the original before sharing it.");
      const token=request.approved ? randomBytes(32).toString("hex") : null;
      const expires=new Date(Date.now()+request.days*864e5).toISOString();
      const {data,error}=await ctx.db.from("evidence_shares").insert({
        organization_id:ctx.organization.id,evidence_id:item.id,requested_by:ctx.user.id,recipient:request.to,
        police_force:request.force,police_reference:request.policeRef,expires_at:expires,allow_download:request.download,
        approved_by:request.approved ? ctx.user.id : null,token_hash:token ? createHash("sha256").update(token).digest("hex") : null,
      }).select("id").single();
      if (error || !data) throw new Error("Could not create the share request.");
      await custody(ctx,item,request.approved ? "External share approved for " + request.to : "External share requested for " + request.to);
      if(!request.approved)await notifyOrganization(ctx,"evidence.requested",item.reference);
      return {shareId:data.id,expires,url:token ? process.env.SUPABASE_URL + "/functions/v1/evidence-share?token=" + token : undefined};
    }
    case "evidence.approveShare":
    case "evidence.revokeShare": {
      requireApproval(ctx,"evidence");
      if(action==="evidence.approveShare"&&item.copy_type==="working"&&body.reviewed!==true)throw new HttpError(400,"Review the complete working copy before approving disclosure.");
      const shareId=z.uuid().parse(body.shareId);
      const {data:share}=await ctx.db.from("evidence_shares").select("*").eq("organization_id",ctx.organization.id).eq("evidence_id",item.id).eq("id",shareId).single();
      if (!share || share.revoked_at || Date.parse(share.expires_at)<=Date.now()) throw new HttpError(404,"The share request is unavailable.");
      if(action==="evidence.approveShare"&&Date.parse(share.expires_at)-Date.now()>ctx.settings.approvals.evidenceMaxDays*864e5)throw new HttpError(400,"This share exceeds the current expiry policy. Create a new request.");
      const token=randomBytes(32).toString("hex");
      const value=action==="evidence.approveShare" ? {approved_by:ctx.user.id,token_hash:createHash("sha256").update(token).digest("hex")} : {revoked_at:new Date().toISOString()};
      const {error}=await ctx.db.from("evidence_shares").update(value).eq("id",shareId).eq("organization_id",ctx.organization.id);
      if (error) throw new Error("The share request could not be updated.");
      await custody(ctx,item,action==="evidence.approveShare" ? "External share approved" : "External share revoked");
      return action==="evidence.approveShare" ? {url:process.env.SUPABASE_URL+"/functions/v1/evidence-share?token="+token} : null;
    }
    default: throw new HttpError(404,"Unknown evidence action.");
  }
}
