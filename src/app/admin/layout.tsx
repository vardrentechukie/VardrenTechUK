import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { Splash } from "@/components/brand/splash";
import { EmptyState } from "@/components/patterns/states";
import { AdminShell } from "@/components/admin/shell";
import { loadAdmin } from "@/server/admin-session";

export const metadata: Metadata = { title: "Vardren · Platform Console", robots: { index: false, follow: false } };

/** The platform console. Only platform administrators with two-step sign-in get past this; everyone else sees an ordinary not-found page. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Splash message="Loading the console" detail="Checking your access" />}><Gate>{children}</Gate></Suspense>;
}

async function Gate({ children }: { children: React.ReactNode }) {
  const result = await loadAdmin();
  if (result.status === "redirect") redirect(result.to);
  if (result.status === "missing") notFound();
  if (result.status === "mfa") return <div className="grid h-dvh place-items-center p-6"><EmptyState title="Two-step sign-in required" body="Turn on two-step sign-in for your account before using the Platform Console." /></div>;
  if (result.status === "error") return <div className="grid h-dvh place-items-center p-6"><EmptyState title="The console could not be loaded" body={result.message} /></div>;
  return <AdminShell email={result.email} role={result.role}>{children}</AdminShell>;
}
