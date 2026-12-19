import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { HttpError } from "./auth-session";
import { requirePlatformAdmin } from "./platform";
import type { PlatformRole } from "@/domain/platform/roles";

export type AdminLoad =
  | { status: "ok"; email: string; role: PlatformRole }
  | { status: "redirect"; to: string }
  | { status: "missing" }
  | { status: "mfa" }
  | { status: "error"; message: string };

/**
 * Decides on the server whether the page may be shown at all. Everyone who is not a platform administrator gets "missing",
 * which the layout turns into an ordinary not-found page, so the console's existence is not advertised. The API checks again on every call.
 */
export const loadAdmin = cache(async (): Promise<AdminLoad> => {
  const requestHeaders = await headers();
  const requested = requestHeaders.get("x-vardren-path") ?? "/admin";
  const next = encodeURIComponent(/^\/admin(\/|\?|$)/.test(requested) && !requested.includes("//") ? requested : "/admin");
  try {
    const admin = await requirePlatformAdmin(requestHeaders);
    return { status: "ok", email: admin.email, role: admin.role };
  } catch (error) {
    if (error instanceof HttpError) {
      const code = (error.details as { code?: string } | undefined)?.code;
      if (error.status === 401) return { status: "redirect", to: `/login?next=${next}&reason=session` };
      if (error.status === 423 || code === "DEVICE_LOCKED") return { status: "redirect", to: `/login?reason=locked&next=${next}` };
      if (code === "MFA_ENROLLMENT_REQUIRED") return { status: "mfa" };
      if (error.status === 404) return { status: "missing" };
      return { status: "error", message: error.message };
    }
    console.error("Vardren platform console failed to load", error instanceof Error ? error.message : "Unknown server error");
    return { status: "error", message: "The console could not be loaded. Please try again." };
  }
});
