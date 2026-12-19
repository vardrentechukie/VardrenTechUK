import { Suspense } from "react";
import { AuditPageView } from "@/components/admin/audit-view";

export default function Page({ searchParams }: { searchParams: Promise<{ company?: string }> }) {
  return <Suspense fallback={null}><Audit searchParams={searchParams} /></Suspense>;
}
async function Audit({ searchParams }: { searchParams: Promise<{ company?: string }> }) {
  const { company } = await searchParams;
  return <AuditPageView initialCompany={company && /^[0-9a-f-]{36}$/i.test(company) ? company : undefined} />;
}
