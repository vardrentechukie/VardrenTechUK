"use client";
import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { mfaCoverage } from "@/domain/platform/security";
import { Async, Empty, Panel, Stat } from "./common";
import { call, useAdminActions, useAdminData, useCan } from "./api";
import { PageHeader } from "./shell";
import type { SecurityRow } from "./types";

const tone = { complete: "success", partial: "warning", none: "critical", empty: "neutral" } as const;

export function SecurityPage() {
  const state = useAdminData<{ companies: SecurityRow[] }>("platform.security");
  const { change } = useAdminActions();
  const mayChange = useCan("manage_companies");
  const [target, setTarget] = React.useState<SecurityRow | null>(null);
  return <>
    <PageHeader title="Security" description="Two-step sign-in and PIN coverage for each company, as counts. You cannot see who the people are." />
    <Async state={state}>{({ companies }) => {
      const active = companies.reduce((n, c) => n + c.active, 0), mfa = companies.reduce((n, c) => n + c.mfa, 0);
      const gaps = companies.filter((c) => c.active > 0 && c.mfa < c.active);
      return <>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Active people" value={active} /><Stat label="With two-step sign-in" value={`${mfaCoverage(active, mfa).percent}%`} tone={mfa < active ? "warning" : undefined} />
          <Stat label="PIN locked now" value={companies.reduce((n, c) => n + c.pin_locked, 0)} /><Stat label="Signed in now" value={companies.reduce((n, c) => n + c.signed_in, 0)} />
        </div>
        {gaps.length > 0 && <p role="status" className="rounded-lg border border-warning/30 bg-warning-subtle px-3 py-2 text-sm text-warning-subtle-foreground">{gaps.length} {gaps.length === 1 ? "company has" : "companies have"} people without two-step sign-in. They cannot use Vardren until they set it up.</p>}
        <Panel><ul className="divide-y divide-border">
          {companies.map((row) => { const coverage = mfaCoverage(row.active, row.mfa);
            return <li key={row.id} className="grid gap-2 px-4 py-3 lg:grid-cols-[minmax(0,2fr)_repeat(4,6rem)_auto] lg:items-center lg:gap-3">
              <span className="min-w-0"><Link href={`/admin/organisations/${row.id}`} className="block truncate text-sm font-medium hover:underline">{row.name}</Link><span className="block truncate font-mono text-xs text-fg-muted">/{row.slug}</span></span>
              <span className="text-sm"><Badge tone={tone[coverage.level]}>{coverage.level === "empty" ? "No people" : `${coverage.percent}% two-step`}</Badge></span>
              <span className="text-sm tabular">{row.pin} <span className="text-xs text-fg-muted">with PIN</span></span>
              <span className="text-sm tabular">{row.pin_locked} <span className="text-xs text-fg-muted">locked</span></span>
              <span className="text-sm tabular">{row.signed_in} <span className="text-xs text-fg-muted">signed in</span></span>
              <span className="lg:text-right">{mayChange && row.signed_in > 0 && <Button size="sm" variant="critical-outline" onClick={() => setTarget(row)}>Sign everyone out</Button>}</span>
            </li>; })}
          {!companies.length && <Empty>No companies yet.</Empty>}
        </ul></Panel>
        <SignOutDialog company={target} onClose={() => setTarget(null)} onConfirm={(reason) => { const row = target!; setTarget(null); void change(() => call<string>("platform.signOutCompany", { id: row.id, reason }), "Signed out.", state.reload); }} />
      </>;
    }}</Async>
  </>;
}

function SignOutDialog({ company, onClose, onConfirm }: { company: SecurityRow | null; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = React.useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the dialog's fields when it closes
  React.useEffect(() => { if (!company) setReason(""); }, [company]);
  return <Dialog open={!!company} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent>
    <DialogHeader><DialogTitle>Sign everyone out of {company?.name}?</DialogTitle><DialogDescription>Ends every current sign-in for the people in this company. Passwords, authenticators and PINs are not changed, so they can sign in again straight away. Use it after a suspected account compromise.</DialogDescription></DialogHeader>
    <label className="grid gap-1 text-sm font-medium">Reason (recorded in the audit log)<Input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300} placeholder="Suspected stolen device, reported by the company…" /></label>
    <DialogFooter><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="critical" disabled={reason.trim().length < 5} onClick={() => onConfirm(reason.trim())}>Sign everyone out</Button></DialogFooter>
  </DialogContent></Dialog>;
}
