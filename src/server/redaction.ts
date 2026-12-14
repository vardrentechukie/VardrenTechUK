import "server-only";
import { HttpError } from "./auth-session";
import type { Context } from "./context";

/**
 * Media redaction requires a worker with Python and FFmpeg.
 * The processing code is kept in `media-process.ts`.
 */
export async function redactEvidence(_ctx: Context, _ref: string, _input: unknown): Promise<never> {
  throw new HttpError(501, "Media redaction is not available in this deployment.");
}
