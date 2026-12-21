"use client";
import * as React from "react";
import { companyPath } from "@/config/routes";
import type { AppId } from "@/config/suite/types";

/** What the server already decided this person may open, as "application/section" keys. Links to anything else are not drawn. */
const LinksContext = React.createContext<ReadonlySet<string>>(new Set());
export const OfficerLinks = LinksContext.Provider;
export const useOfficerLinks = () => React.useContext(LinksContext);
/** The desktop address for a section, or null when this person cannot open it. */
export const companyHref = (links: ReadonlySet<string>, app: AppId, nav: string) => (links.has(`${app}/${nav}`) ? companyPath(app, nav) : null);
