import { COMPANY_BASE, appIdForSegment, segmentForApp } from "../../config/routes.ts";
import { isCompanyAddress } from "../../domain/tenant-address.ts";
import { isAppId } from "../../config/suite/apps.ts";
import type { AppId } from "../../config/suite/types";

export type Place = { app: string | null; nav: string };
export type Located = { base: string | null; place: Place };

/**
 * Where the workspace is, read from the page address. Two forms are understood:
 * - /company/<application>/<section>: the signed-in company workspace. The company comes from the signed-in session, never the address.
 * - /<company>/<application>/<section>: a company's own address, kept so existing links and branded sign-in keep working.
 * Anything else (for example /login or /prototype) has no base, so the address is left alone.
 */
export function locate(pathname: string, search: string): Located {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === COMPANY_BASE.slice(1)) {
    const app = appIdForSegment(parts[1]);
    return { base: COMPANY_BASE, place: { app, nav: app ? parts[2] ?? "" : "" } };
  }
  void search;
  if (isCompanyAddress(parts[0])) return { base: `/${parts[0]}`, place: { app: parts[1] && isAppId(parts[1]) ? parts[1] : null, nav: parts[1] && isAppId(parts[1]) ? parts[2] ?? "" : "" } };
  return { base: null, place: { app: null, nav: "" } };
}

/** The address for a place under a base. A company address names the application; /company uses its path segment. */
export function placeAddress(base: string, app: string | null, nav = ""): string {
  if (!app) return base;
  const segment = base === COMPANY_BASE ? segmentForApp(app as AppId) : app;
  return `${base}/${segment}${nav ? `/${nav}` : ""}`;
}

/** Pages that show the workspace without a company address; once signed in they move to /company so every page can be linked to. */
export const workspaceEntryPaths = ["/login", "/prototype", "/app"];
