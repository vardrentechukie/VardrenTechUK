import "server-only";
import { z } from "zod";
import { HttpError } from "./auth-session";
import { readLimitedBody } from "./http";
import type { Context } from "./context";

/**
 * The browser sends large files directly to private storage with a short-lived
 * signed URL, then finalises them here by reference.
 */
export const bucket = "vardren-evidence";
export const directUploadThreshold = 3.5 * 1024 * 1024;

const staged = z.object({ path: z.string().min(1).max(300), name: z.string().max(260), type: z.string().max(120) });
export type ParsedUpload = { metadata: unknown; file?: File; staged?: z.infer<typeof staged> };

export async function readUploadRequest(request: Request, maxBytes: number): Promise<ParsedUpload> {
  if ((request.headers.get("content-type") ?? "").startsWith("application/json")) {
    const body = z.object({ metadata: z.unknown(), staged }).parse(JSON.parse(new TextDecoder().decode(await readLimitedBody(request, 50_000))));
    return { metadata: body.metadata, staged: body.staged };
  }
  const bytes = await readLimitedBody(request, maxBytes);
  const form = await new Request(request.url, { method: "POST", headers: { "Content-Type": request.headers.get("content-type") ?? "" }, body: bytes }).formData();
  const file = form.get("file");
  return { metadata: JSON.parse(String(form.get("metadata") ?? "{}")), file: file instanceof File ? file : undefined };
}

export const stagingPrefix = (ctx: Context) => `staging/${ctx.organization.id}/${ctx.user.id}/`;

export async function resolveUpload(ctx: Context, upload: ParsedUpload, maxBytes: number, label = "file") {
  if (upload.file) return upload.file;
  if (!upload.staged) throw new HttpError(400, `Choose a ${label}.`);
  const { path, name, type } = upload.staged;
  if (!path.startsWith(stagingPrefix(ctx)) || path.includes("..")) throw new HttpError(403, "This upload belongs to another account.");
  const storage = ctx.db.storage.from(bucket);
  const { data, error } = await storage.download(path);
  if (error || !data) throw new HttpError(404, "The uploaded file could not be found. Please retry.");
  await storage.remove([path]);
  if (data.size < 1 || data.size > maxBytes) throw new HttpError(413, "This file is too large.");
  return new File([data], name || "upload", { type });
}
