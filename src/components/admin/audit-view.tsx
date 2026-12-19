"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Async, AuditList } from "./common";
import { useAdminData } from "./api";
import { PageHeader } from "./shell";
import type { AuditPage, Overview } from "./types";

type Filters = { organizationId: string; actor: string; action: string; from: string; to: string };
const blank: Filters = { organizationId: "", actor: "", action: "", from: "", to: "" };

export function AuditPageView({ initialCompany }: { initialCompany?: string }) {
  const [draft, setDraft] = React.useState<Filters>({ ...blank, organizationId: initialCompany ?? "" });
  const [applied, setApplied] = React.useState<Filters>(draft);
  const [page, setPage] = React.useState(1);
  const companies = useAdminData<Overview>("platform.overview");
  const input = React.useMemo(() => ({ page, ...Object.fromEntries(Object.entries(applied).filter(([, value]) => value)) }), [applied, page]);
  const state = useAdminData<AuditPage>("platform.auditLog", input);
  const set = (key: keyof Filters) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDraft((current) => ({ ...current, [key]: event.target.value }));
  return <>
    <PageHeader title="Audit log" description="Every action taken from the platform console, newest first. Entries cannot be edited or deleted." />
    <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => { event.preventDefault(); setPage(1); setApplied(draft); }}>
      <label className="grid gap-1 text-xs font-medium">Company<select value={draft.organizationId} onChange={set("organizationId")} className="h-10 rounded-md border border-border bg-surface-raised px-2 text-sm sm:h-8"><option value="">All companies</option>{companies.data?.companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="grid gap-1 text-xs font-medium">Actor<Input value={draft.actor} onChange={set("actor")} maxLength={120} placeholder="E-mail" /></label>
      <label className="grid gap-1 text-xs font-medium">Action<Input value={draft.action} onChange={set("action")} maxLength={120} placeholder="e.g. suspended" /></label>
      <label className="grid gap-1 text-xs font-medium">From<Input type="date" value={draft.from} onChange={set("from")} /></label>
      <label className="grid gap-1 text-xs font-medium">To<Input type="date" value={draft.to} onChange={set("to")} /></label>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-5"><Button type="submit">Apply filters</Button><Button type="button" variant="secondary" onClick={() => { setDraft(blank); setApplied(blank); setPage(1); }}>Clear</Button></div>
    </form>
    <Async state={state}>{(data) => <div className="grid gap-3"><AuditList rows={data.rows} /><Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} noun="entries" /></div>}</Async>
  </>;
}
