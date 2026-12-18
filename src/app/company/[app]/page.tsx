import { Suspense } from "react";
import Loading from "../loading";
import { notFound, redirect } from "next/navigation";
import { appIdForSegment, companyPath } from "@/config/routes";
import { entryNav } from "@/config/suite/apps";
import { loadCompany } from "@/server/company-session";

/** /company/<application> opens that application's first section. */
export default function Page({ params }: { params: Promise<{ app: string }> }) {
  return <Suspense fallback={<Loading />}><AppEntry params={params} /></Suspense>;
}

async function AppEntry({ params }: { params: Promise<{ app: string }> }) {
  const { app: segment } = await params;
  const id = appIdForSegment(segment);
  const result = await loadCompany();
  if (result.status !== "ok" || !id) return notFound();
  const app = result.data.apps.find((entry) => entry.id === id);
  if (!app) return notFound();
  redirect(companyPath(id, entryNav(app)));
}
