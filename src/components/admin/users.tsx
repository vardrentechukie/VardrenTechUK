"use client";
import * as React from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { platformRoles, roleLabels, roleSummaries, type PlatformRole } from "@/domain/platform/roles";
import { Async, Empty, Panel } from "./common";
import { call, useAdminActions, useAdminData, when } from "./api";
import { PageHeader } from "./shell";
import type { AdminUsers } from "./types";

const selectClass = "h-10 rounded-md border border-border bg-surface-raised px-2 text-sm sm:h-8";

export function UsersPage() {
  const state = useAdminData<AdminUsers>("platform.admins");
  const { change } = useAdminActions();
  const [adding, setAdding] = React.useState(false);
  return <Async state={state}>{(data) => {
    const owner = data.me.role === "owner"; // the server checks again on every action
    const active = data.admins.filter((row) => row.enabled);
    return <>
      <PageHeader title="Platform users" description="Who can use this console, and what each person may do. Nobody here can see a company's own records, whatever the role."
        action={owner ? <Button onClick={() => setAdding(true)} disabled={!data.migrationApplied}><Plus /> Add person</Button> : undefined} />
      {!data.migrationApplied && <p role="status" className="rounded-lg border border-warning/30 bg-warning-subtle px-3 py-2 text-sm text-warning-subtle-foreground">Roles are not available yet: the platform administrators database migration has not been applied to this environment. Only administrators named in the server configuration can use the console.</p>}
      <Panel><ul className="divide-y divide-border">
        {data.configuredOwners > 0 && <li className="flex flex-wrap items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{data.configuredOwners} set by server configuration</p><p className="text-xs text-fg-muted">Always owners. Changed only by editing the server&apos;s environment settings.</p></div><Badge tone="info">Owner</Badge></li>}
        {active.map((row) => <li key={row.userId} className="flex flex-wrap items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{row.email}{row.userId === data.me.id && <span className="font-normal text-fg-muted"> (you)</span>}</p><p className="text-xs text-fg-muted">Added {when(row.createdAt)}</p></div>
          {owner && row.userId !== data.me.id ? <>
            <label className="text-sm"><span className="sr-only">Role for {row.email}</span><select className={selectClass} value={row.role} onChange={(event) => void change(() => call("platform.setAdminRole", { userId: row.userId, role: event.target.value }), `${row.email} is now ${roleLabels[event.target.value as PlatformRole]}.`, state.reload)}>{platformRoles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}</select></label>
            <Button size="sm" variant="critical-outline" onClick={() => { if (window.confirm(`Remove ${row.email} from the platform console?`)) void change(() => call("platform.removeAdmin", { userId: row.userId }), `${row.email} was removed.`, state.reload); }}>Remove</Button></>
            : <Badge tone={row.role === "owner" ? "info" : "neutral"}>{roleLabels[row.role]}</Badge>}
        </li>)}
        {!active.length && data.migrationApplied && <Empty>No one has been added yet. Add a person to give them a role.</Empty>}
      </ul></Panel>
      <section className="grid gap-2 sm:grid-cols-3" aria-label="Roles">{platformRoles.map((role) => <div key={role} className="soft-card p-4"><h2 className="text-sm font-semibold">{roleLabels[role]}</h2><p className="mt-1 text-xs text-fg-muted">{roleSummaries[role]}</p></div>)}</section>
      <AddDialog open={adding} onOpenChange={setAdding} onAdd={(input) => change(async () => { await call("platform.addAdmin", input); setAdding(false); }, "Platform user added.", state.reload)} />
    </>;
  }}</Async>;
}

function AddDialog({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (open: boolean) => void; onAdd: (input: { email: string; role: PlatformRole }) => Promise<void> }) {
  const [email, setEmail] = React.useState(""); const [role, setRole] = React.useState<PlatformRole>("read_only"); const [busy, setBusy] = React.useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the dialog's fields when it closes
  React.useEffect(() => { if (!open) { setEmail(""); setRole("read_only"); } }, [open]);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent>
    <DialogHeader><DialogTitle>Add a platform user</DialogTitle><DialogDescription>They need a Vardren account with two-step sign-in and a PIN. Their access is recorded in the audit log.</DialogDescription></DialogHeader>
    <label className="grid gap-1 text-sm font-medium">E-mail<Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@vardren.co.uk" /></label>
    <label className="grid gap-1 text-sm font-medium">Role<select className={selectClass} value={role} onChange={(event) => setRole(event.target.value as PlatformRole)}>{platformRoles.map((item) => <option key={item} value={item}>{roleLabels[item]}</option>)}</select><span className="text-xs font-normal text-fg-muted">{roleSummaries[role]}</span></label>
    <DialogFooter><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button loading={busy} disabled={!/^\S+@\S+\.\S+$/.test(email)} onClick={() => { setBusy(true); void onAdd({ email: email.trim(), role }).finally(() => setBusy(false)); }}>Add</Button></DialogFooter>
  </DialogContent></Dialog>;
}
