"use client";
import { ErrorState } from "@/components/patterns/states";

export default function CompanyError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <div className="grid min-h-[50dvh] place-items-center p-6"><ErrorState title="This page could not be shown" body="Something went wrong while opening this page. Nothing you entered has been lost." reference={error.digest} onRetry={unstable_retry} /></div>;
}
