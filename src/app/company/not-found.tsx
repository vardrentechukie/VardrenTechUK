import Link from "next/link";
import { EmptyState } from "@/components/patterns/states";

export default function CompanyNotFound() {
  return <div className="grid min-h-[50dvh] place-items-center p-6"><EmptyState title="That page is not available" body="It may have moved, or your role may not include it." action={<Link href="/company" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Go to Today</Link>} /></div>;
}
