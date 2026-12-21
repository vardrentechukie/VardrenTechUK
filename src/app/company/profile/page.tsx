import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { loadCompany } from "@/server/company-session";
import Loading from "../loading";
import { LegacyHost } from "@/components/company/legacy-host";

export const metadata: Metadata = { title: "Profile", robots: { index: false, follow: false } };
export default function Page() { return <Suspense fallback={<Loading />}><Entry /></Suspense>; }
async function Entry() {
  const result = await loadCompany();
  if (result.status === "ok" && result.data.user.frontline) redirect("/officer/profile");
  return <LegacyHost screen="profile" title="Profile" />;
}
