"use client";
import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMicros, poundsToMicros } from "@/domain/theo/org-limits";
import { Async, Empty, Panel, Stat } from "./common";
import { call, useAdminActions, useAdminData, useCan } from "./api";
import { PageHeader } from "./shell";
import type { TheoUsage, TheoUsageRow } from "./types";

const n = (value: number) => value.toLocaleString("en-GB");

export function TheoUsagePage() {
  const state = useAdminData<TheoUsage>("platform.theoUsage");
  const { change } = useAdminActions();
  const mayChange = useCan("manage_companies");
  const [target, setTarget] = React.useState<TheoUsageRow | null>(null);
  return <>
    <PageHeader title="Theo usage" description="Messages, tokens and cost per company for the last 30 days, from Theo's usage log. Counts only: you cannot see anyone's conversations." />
    <Async state={state}>{(data) => {
      const sum = (pick: (row: TheoUsageRow) => number) => data.companies.reduce((total, row) => total + pick(row), 0);
      return <>
        {!data.usageAvailable && <p role="status" className="rounded-lg border border-warning/30 bg-warning-subtle px-3 py-2 text-sm text-warning-subtle-foreground">Theo&apos;s usage log is not available here yet (the Theo database migration has not been applied).</p>}
        {!data.limitsAvailable && <p role="status" className="rounded-lg border border-warning/30 bg-warning-subtle px-3 py-2 text-sm text-warning-subtle-foreground">Company limits are not available yet: the Theo limits database migration has not been applied. Server-wide limits still apply.</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Messages (30 days)" value={sum((row) => row.messages30d)} /><Stat label="Tokens (30 days)" value={n(sum((row) => row.tokens30d))} />
          <Stat label="Cost (30 days)" value={formatMicros(sum((row) => row.cost30d))} /><Stat label="Cost (last 24 hours)" value={formatMicros(sum((row) => row.costToday))} />
        </div>
        {data.serverLimits && <p className="text-xs text-fg-muted">Server-wide limit per company: {n(data.serverLimits.tokensPerOrgPerDay)} tokens a day{data.serverLimits.costMicrosPerOrgPerDay > 0 ? `, ${formatMicros(data.serverLimits.costMicrosPerOrgPerDay)} a day` : ", no daily cost cap"}. A company limit can only lower these.</p>}
        {data.serverLimits && data.serverLimits.costMicrosPerOrgPerDay === 0 && <p className="text-xs text-fg-muted">Cost figures are zero unless the per-million-token prices are set in the server&apos;s environment.</p>}
        <Panel><ul className="divide-y divide-border">
          {data.companies.map((row) => <li key={row.id} className="grid gap-2 px-4 py-3 lg:grid-cols-[minmax(0,2fr)_6rem_7rem_6rem_8rem_auto] lg:items-center lg:gap-3">
            <span className="min-w-0"><Link href={`/admin/organisations/${row.id}`} className="block truncate text-sm font-medium hover:underline">{row.name}</Link><span className="block truncate text-xs text-fg-muted">{row.enabled ? <Badge tone="success">Theo on</Badge> : <Badge>Theo off</Badge>}</span></span>
            <span className="text-sm tabular">{n(row.messages30d)} <span className="text-xs text-fg-muted">messages</span></span>
            <span className="text-sm tabular">{n(row.tokens30d)} <span className="text-xs text-fg-muted">tokens</span></span>
            <span className="text-sm tabular">{formatMicros(row.cost30d)}</span>
            <span className="text-xs text-fg-muted">Limit: {row.tokensPerDay ? `${n(row.tokensPerDay)} tokens` : "server default"}{row.costMicrosPerDay ? `, ${formatMicros(row.costMicrosPerDay)}` : ""}</span>
            <span className="lg:text-right">{mayChange && data.limitsAvailable && <Button size="sm" variant="secondary" onClick={() => setTarget(row)}>Set limits</Button>}</span>
          </li>)}
          {!data.companies.length && <Empty>No companies yet.</Empty>}
        </ul></Panel>
        <LimitsDialog row={target} onClose={() => setTarget(null)} onSave={(tokensPerDay, cost) => { const row = target!; setTarget(null); void change(() => call("platform.setTheoLimits", { id: row.id, tokensPerDay, cost }), `Theo limits updated for ${row.name}.`, state.reload); }} />
      </>;
    }}</Async>
  </>;
}

function LimitsDialog({ row, onClose, onSave }: { row: TheoUsageRow | null; onClose: () => void; onSave: (tokensPerDay: number | null, cost: string | null) => void }) {
  const [tokens, setTokens] = React.useState(""); const [cost, setCost] = React.useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fills the dialog's fields when it opens
  React.useEffect(() => { setTokens(row?.tokensPerDay ? String(row.tokensPerDay) : ""); setCost(row?.costMicrosPerDay ? String(row.costMicrosPerDay / 1_000_000) : ""); }, [row]);
  const tokenValue = tokens.trim() === "" ? null : Number(tokens);
  const tokensOk = tokenValue === null || (Number.isInteger(tokenValue) && tokenValue >= 1000 && tokenValue <= 1_000_000_000);
  const costOk = cost.trim() === "" || (poundsToMicros(cost) ?? 0) >= 1;
  return <Dialog open={!!row} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent>
    <DialogHeader><DialogTitle>Theo limits for {row?.name}</DialogTitle><DialogDescription>Daily limits for the whole company. They can only be lower than the server-wide limits. Leave a box empty to use the server default.</DialogDescription></DialogHeader>
    <label className="grid gap-1 text-sm font-medium">Tokens a day<Input inputMode="numeric" value={tokens} onChange={(event) => setTokens(event.target.value.replace(/[^\d]/g, ""))} placeholder="Server default" />{!tokensOk && <span className="text-xs font-normal text-critical-text">Use a whole number from 1,000.</span>}</label>
    <label className="grid gap-1 text-sm font-medium">Cost a day (£)<Input inputMode="decimal" value={cost} onChange={(event) => setCost(event.target.value)} placeholder="No company cap" />{!costOk && <span className="text-xs font-normal text-critical-text">Use pounds, for example 25 or 12.50.</span>}</label>
    <DialogFooter><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!tokensOk || !costOk} onClick={() => onSave(tokenValue, cost.trim() === "" ? null : cost.trim())}>Save limits</Button></DialogFooter>
  </DialogContent></Dialog>;
}
