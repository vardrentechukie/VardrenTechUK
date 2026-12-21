"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { companyPath } from "@/config/routes";
import { resolveNav } from "@/config/suite/apps";
import type { AppId } from "@/config/suite/types";
import type { SuiteApps } from "@/prototype/suite/client";
import { requestCreate } from "@/prototype/suite/intent";

export type NavTo = (app: string | null, nav?: string) => void;
type CompanyState = { data: SuiteApps; platformAdmin: boolean; go: NavTo; hrefFor: (app: string | null, nav?: string) => string; newKey: number; startNew: (quick: { app: string; nav: string; intent: string }) => void };

const Company = React.createContext<CompanyState | null>(null);
const SELECTION_KEY = "vardren.selected-organization";

export function CompanyProvider({ data, platformAdmin, children }: { data: SuiteApps; platformAdmin: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const [newKey, setNewKey] = React.useState(0);
  // The server chose this organisation from the validated session. Client calls use the same one, even if another tab switched company.
  React.useLayoutEffect(() => { sessionStorage.setItem(SELECTION_KEY, data.organization.id); }, [data.organization.id]);
  const hrefFor = React.useCallback((rawApp: string | null, rawNav = "") => {
    const { app, nav } = rawApp && rawNav ? resolveNav(data.apps, rawApp, rawNav) : { app: rawApp, nav: rawNav };
    return companyPath((app as AppId | null) ?? null, nav || undefined);
  }, [data.apps]);
  const go = React.useCallback<NavTo>((app, nav) => { router.push(hrefFor(app, nav)); }, [router, hrefFor]);
  const startNew = React.useCallback((quick: { app: string; nav: string; intent: string }) => {
    requestCreate(quick.intent); setNewKey((value) => value + 1); go(quick.app, quick.nav);
  }, [go]);
  const value = React.useMemo(() => ({ data, platformAdmin, go, hrefFor, newKey, startNew }), [data, platformAdmin, go, hrefFor, newKey, startNew]);
  return <Company.Provider value={value}>{children}</Company.Provider>;
}

export function useCompany() {
  const value = React.useContext(Company);
  if (!value) throw new Error("useCompany must be used inside the company workspace.");
  return value;
}
