"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Async, Panel } from "./common";
import { call, useAdminActions, useAdminData } from "./api";
import { PageHeader } from "./shell";
import type { CompanyDetail } from "./types";

export function EntitlementsPage({ id }: { id: string }) {
  const state = useAdminData<CompanyDetail>("platform.company", { id });
  return <Async state={state}>{(data) => <Editor id={id} data={data} />}</Async>;
}

function Editor({ id, data }: { id: string; data: CompanyDetail }) {
  const { change } = useAdminActions();
  const router = useRouter();
  const [chosen, setChosen] = React.useState<string[]>(data.modules.granted);
  const [busy, setBusy] = React.useState(false);
  const changed = chosen.length !== data.modules.granted.length || chosen.some((entry) => !data.modules.granted.includes(entry));
  const toggle = (moduleId: string, on: boolean) => setChosen((current) => on ? [...current, moduleId] : current.filter((entry) => entry !== moduleId));
  const save = async () => { setBusy(true); await change(() => call("platform.setModules", { id, modules: chosen.length === data.modules.available.length ? null : chosen }), `Modules updated for ${data.company.name}.`, () => router.push(`/admin/organisations/${id}`)); setBusy(false); };
  return <>
    <PageHeader title={`Modules for ${data.company.name}`} description="Choose what this company has bought. My work and Settings come with every plan. Switching a module off hides it from everyone in the company at once; nothing is deleted, and switching it back on restores access." />
    <nav aria-label="Breadcrumb" className="-mt-4 text-xs text-fg-muted"><Link className="underline" href="/admin/organisations">Companies</Link> / <Link className="underline" href={`/admin/organisations/${id}`}>{data.company.name}</Link> / Modules</nav>
    <Panel><ul className="divide-y divide-border">
      {data.modules.available.map((entry) => <li key={entry.id}><label className="flex cursor-pointer items-start gap-3 px-4 py-3">
        <input type="checkbox" className="mt-1 size-4 accent-primary" checked={chosen.includes(entry.id)} onChange={(event) => toggle(entry.id, event.target.checked)} />
        <span className="min-w-0"><span className="block text-sm font-medium">{entry.label}</span><span className="block text-xs text-fg-muted">{entry.description}</span></span></label></li>)}
    </ul></Panel>
    {chosen.length === 0 && <p role="alert" className="text-sm text-critical-text">Choose at least one module, or suspend the company instead.</p>}
    <div className="flex gap-2"><Button loading={busy} disabled={!changed || chosen.length === 0} onClick={() => void save()}>Save modules</Button><Button asChild variant="secondary"><Link href={`/admin/organisations/${id}`}>Cancel</Link></Button></div>
  </>;
}
