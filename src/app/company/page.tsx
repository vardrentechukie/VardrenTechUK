import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { loadCompany } from "@/server/company-session";
import Loading from "./loading";
import { TodayRoute } from "./today-route";

export const metadata: Metadata = { title: "Today", robots: { index: false, follow: false } };
export default function Page() { return <Suspense fallback={<Loading />}><Entry /></Suspense>; }
async function Entry() {
  const result = await loadCompany();
  if (result.status === "ok" && result.data.user.frontline) redirect("/officer/home");
  return <TodayRoute />;
}
