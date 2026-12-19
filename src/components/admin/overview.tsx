"use client";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Async, AuditList, Panel, Stat } from "./common";
import { useAdminData } from "./api";
import { PageHeader } from "./shell";
import type { Overview } from "./types";

export function OverviewPage() {
  const state = useAdminData<Overview>("platform.overview");
  return <>
    <PageHeader title="Overview" description="The whole platform at a glance. Figures are counts only: you cannot see a company's records, messages or people from here." />
    <Async state={state}>{(data) => {
      const suspended = data.companies.filter((item) => item.suspended_at);
      const quiet = data.companies.filter((item) => !item.suspended_at && (!item.last_activity || Date.now() - Date.parse(item.last_activity) > 14 * 864e5));
      return <>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Companies" value={data.companies.length} /><Stat label="Active people" value={data.companies.reduce((n, c) => n + c.active_members, 0)} />
          <Stat label="Sites" value={data.companies.reduce((n, c) => n + c.sites, 0)} /><Stat label="Suspended" value={suspended.length} tone={suspended.length ? "warning" : undefined} />
        </div>
        <section className="grid gap-2"><h2 className="text-sm font-semibold">Needs attention</h2>
          <Panel><ul className="divide-y divide-border">
            {!data.theo.migrationApplied && <li className="px-4 py-3 text-sm">Theo cannot be switched on: its database migration has not been applied here.</li>}
            {data.theo.migrationApplied && !data.theo.serverReady && <li className="px-4 py-3 text-sm">Theo is unavailable until the server is configured. {data.theo.serverReason}</li>}
            {!data.health.chatSignalConfigured && <li className="px-4 py-3 text-sm">Live chat signals are not configured (CHAT_SIGNAL_SECRET missing or too short).</li>}
            {suspended.map((item) => <li key={item.id} className="flex items-center gap-2 px-4 py-3 text-sm"><Badge tone="warning">Suspended</Badge><Link className="font-medium underline-offset-2 hover:underline" href={`/admin/organisations/${item.id}`}>{item.name}</Link><span className="truncate text-fg-muted">{item.suspended_reason}</span></li>)}
            {quiet.map((item) => <li key={item.id} className="flex items-center gap-2 px-4 py-3 text-sm"><Badge>No activity in 14 days</Badge><Link className="font-medium underline-offset-2 hover:underline" href={`/admin/organisations/${item.id}`}>{item.name}</Link></li>)}
            {data.theo.migrationApplied && data.theo.serverReady && data.health.chatSignalConfigured && !suspended.length && !quiet.length && <li className="px-4 py-6 text-center text-sm text-fg-muted list-none">Nothing needs attention.</li>}
          </ul></Panel></section>
        <section className="grid gap-2"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Latest platform actions</h2><Link className="text-xs underline" href="/admin/audit">Audit log</Link></div><AuditList rows={data.audit.slice(0, 8)} /></section>
      </>;
    }}</Async>
  </>;
}
