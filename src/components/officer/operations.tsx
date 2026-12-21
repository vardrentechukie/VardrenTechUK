"use client";
import Link from "next/link";
import { BookOpenText, FileSignature, ListChecks, NotebookPen, Route as RouteIcon, TriangleAlert, HeartPulse } from "lucide-react";
import { EmptyState } from "@/components/patterns/states";
import { OfficerRecordScreen } from "./record-screen";
import { useCompany } from "@/components/company/context";
import { companyHref, useOfficerLinks } from "./context";

const items = [
  { label: "Incidents", note: "Report and review incidents", Icon: TriangleAlert, app: "operations", nav: "incidents" },
  { label: "Occurrence book", note: "Daily entries and your notebook", Icon: BookOpenText, app: "operations", nav: "occurrence" },
  { label: "Statements and forms", note: "Complete operational reports", Icon: FileSignature, app: "operations", nav: "statements" },
  { label: "Pocket notebook", note: "Your personal notebook entries", Icon: NotebookPen, app: "operations", nav: "notebook" },
  { label: "Patrols", note: "Start and complete patrols", Icon: RouteIcon, app: "patrols", nav: "runs" },
  { label: "Site instructions", note: "Assignment instructions for your site", Icon: ListChecks, app: "documents", nav: "instructions" },

] as const;

/** Where an officer's records live. Each tile opens the full screen for that record type; tiles for things this person cannot open are not drawn. */
export function OfficerOperations() {
  const links = useOfficerLinks();
  const { data } = useCompany();
  const canUseSafety = data.apps.some((app) => app.id === "operations");
  const shown = items.map((item) => ({ ...item, href: companyHref(links, item.app, item.nav) })).filter((item): item is typeof item & { href: string } => !!item.href);
  if (!shown.length && !canUseSafety) return <div className="p-4"><EmptyState title="Nothing to show" body="Your account has no operational records switched on. Ask your manager." /></div>;
  return (
    <div className="grid gap-3 p-4">
      <h1 className="text-lg font-semibold">Operations</h1>
      <ul className="grid gap-2">{shown.map(({ label, note, Icon, href }) => (
        <li key={label}><Link href={href} className="flex min-h-16 items-center gap-3 rounded-2xl bg-surface-raised p-4 shadow-xs active:bg-surface-hover"><Icon className="size-6 shrink-0" aria-hidden /><span className="min-w-0"><span className="block text-sm font-semibold">{label}</span><span className="block truncate text-xs text-fg-muted">{note}</span></span></Link></li>))}</ul>
      {canUseSafety && <section id="welfare" className="scroll-mt-4 rounded-2xl bg-surface-raised p-3 shadow-xs">
        <h2 className="flex items-center gap-2 p-2 text-sm font-semibold"><HeartPulse className="size-5" aria-hidden /> Welfare checks</h2>
        <OfficerRecordScreen root="safety" />
      </section>}
    </div>
  );
}
