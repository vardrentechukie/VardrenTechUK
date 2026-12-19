"use client";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Async, Empty, Panel } from "./common";
import { ago, call, time, useAdminActions, useAdminData, useCan } from "./api";
import { PageHeader } from "./shell";
import { supportStatus, type Overview } from "./types";
import { useNow } from "@/lib/use-now";

export function SupportPage() {
  const state = useAdminData<Overview>("platform.overview");
  const { change } = useAdminActions();
  const now = useNow();
  const mayRevoke = useCan("support");
  return <>
    <PageHeader title="Support access" description="One-time codes that give a named person temporary administrator rights in one company. Create them from the company's page. Each is recorded, time-limited and can be revoked." />
    <Async state={state}>{(data) => <Panel><ul className="divide-y divide-border">
      {data.support.map((row) => { const company = data.companies.find((item) => item.id === row.organization_id); const status = supportStatus(row, now); const live = status === "In session" || status === "Waiting to be used";
        return <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{company ? <Link className="hover:underline" href={`/admin/organisations/${company.id}`}>{company.name}</Link> : "Company"} <span className="font-normal text-fg-muted">· {row.session_minutes} min session{row.note ? ` · ${row.note}` : ""}</span></p>
          <p className="text-xs text-fg-muted">Created {ago(row.created_at, now)}{row.session_until && row.redeemed_at ? ` · ends ${time(row.session_until)}` : ""}</p></div>
          <Badge tone={status === "In session" ? "warning" : status === "Waiting to be used" ? "info" : "neutral"}>{status}</Badge>
          {mayRevoke && live && <Button size="sm" variant="critical-outline" onClick={() => void change(() => call("platform.revokeSupport", { id: row.id }), "Support access was revoked.", state.reload)}>Revoke</Button>}</li>; })}
      {!data.support.length && <Empty>No support codes yet.</Empty>}
    </ul></Panel>}</Async>
  </>;
}
