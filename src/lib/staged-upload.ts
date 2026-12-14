"use client";
import { createClient } from "@supabase/supabase-js";

/** Larger uploads go directly to private storage. */
export const directUploadThreshold = 3.5 * 1024 * 1024;

export type StagedFile = { path: string; name: string; type: string };

/** Uploads a file straight to private storage and returns a reference to send to the API. */
export async function stageFile(file: File, organizationId?: string): Promise<StagedFile> {
  const response = await fetch("/api/uploads/sign", {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ organizationId, size: file.size }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "The upload could not be prepared.");
  const { path, token, bucket, supabaseUrl, publishableKey } = body.result as { path: string; token: string; bucket: string; supabaseUrl: string; publishableKey: string };
  const client = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { error } = await client.storage.from(bucket).uploadToSignedUrl(path, token, file, { contentType: file.type });
  if (error) throw new Error("The file could not be uploaded. Please retry.");
  return { path, name: file.name, type: file.type };
}
