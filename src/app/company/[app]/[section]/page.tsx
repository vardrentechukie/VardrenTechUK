import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "../../loading";
import { notFound, redirect } from "next/navigation";
import { appIdForSegment, companyPath } from "@/config/routes";
import { resolveNav } from "@/config/suite/apps";
import { loadCompany } from "@/server/company-session";
import { SectionRoute } from "./section-route";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * One section of one application. The application must be one this person's role and plan include, and the section must exist in it;
 * anything else is not found. Sections that were folded into another keep their old addresses by redirecting.
 */
export default function Page({ params }: { params: Promise<{ app: string; section: string }> }) {
  return <Suspense fallback={<Loading />}><SectionEntry params={params} /></Suspense>;
}

async function SectionEntry({ params }: { params: Promise<{ app: string; section: string }> }) {
  const { app: segment, section } = await params;
  const id = appIdForSegment(segment);
  const result = await loadCompany();
  if (result.status !== "ok" || !id) return notFound();
  const app = result.data.apps.find((entry) => entry.id === id);
  if (!app) return notFound();
  const resolved = resolveNav(result.data.apps, id, section);
  if (resolved.app !== id || resolved.nav !== section) redirect(companyPath(resolved.app as typeof id, resolved.nav));
  if (!app.nav.some((entry) => entry.id === section)) return notFound();
  return <SectionRoute app={id} section={section} />;
}
