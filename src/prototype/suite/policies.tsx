"use client";
import * as React from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/patterns/states";
import { toast } from "@/components/ui/toast";
import { suite, useLoad } from "./client";
import { Page, Panel } from "./collection-view";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

type Mine = { id: string; reference: string; title: string; version: string; body: string; acknowledged: boolean; acknowledgedAt: string | null };

/** The policies the signed-in employee has to read, with a record of when they confirmed it. */
export function MyPolicies() {
  const { data, error, loading, reload } = useLoad<Mine[]>(() => suite("hr.myPolicies", {}), "my-policies");
  const [busy, setBusy] = React.useState<string>();
  const confirm = async (policy: Mine) => {
    setBusy(policy.id);
    try { await suite("hr.acknowledgePolicy", { policyId: policy.id }); toast({ title: "Recorded", description: `You have confirmed you have read ${policy.title}.`, tone: "success" }); reload(); }
    catch (e) { toast({ title: "That could not be recorded", description: e instanceof Error ? e.message : undefined, tone: "critical" }); } finally { setBusy(undefined); }
  };
  const waiting = (data ?? []).filter((policy) => !policy.acknowledged).length;
  return (
    <Page title="Policies to read" sub={data ? (waiting ? `${waiting} ${waiting === 1 ? "policy needs" : "policies need"} your confirmation.` : "You are up to date.") : undefined}>
      {error ? <EmptyState title="Policies could not be loaded" body={error} /> : loading && !data ? <p className="text-sm text-fg-muted">Loading…</p> : !data?.length ? <EmptyState title="No policies to acknowledge" body="Your company has not asked for any acknowledgements." /> : (
        <div className="grid gap-3">{data.map((policy) => (
          <Panel key={policy.id} title={`${policy.title} (version ${policy.version})`} action={policy.acknowledged ? <Badge tone="success">Confirmed {policy.acknowledgedAt ? date(policy.acknowledgedAt) : ""}</Badge> : <Badge tone="warning">Needs confirmation</Badge>}>
            <details><summary className="cursor-pointer text-sm font-medium">Read the policy</summary><div className="mt-2 whitespace-pre-wrap text-sm text-fg-secondary">{policy.body}</div></details>
            {!policy.acknowledged && <div><Button size="sm" loading={busy === policy.id} onClick={() => confirm(policy)}><Check className="size-4" aria-hidden="true" /> I have read and understood this policy</Button></div>}
          </Panel>))}
        </div>)}
    </Page>
  );
}

type Coverage = { policyId: string; reference: string; title: string; version: string; required: number; acknowledged: number; percent: number | null; outstanding: { id: string; name: string; number: string }[]; outstandingTotal: number };

/** For HR: who has and has not acknowledged each published policy version. */
export function PolicyCoverage() {
  const { data, error, loading } = useLoad<{ policies: Coverage[] }>(() => suite("hr.policyStatus", {}), "policy-status");
  return (
    <Page title="Policy acknowledgements" sub="Current employees who have confirmed the published version of each policy. Publishing a new version asks everyone again.">
      {error ? <EmptyState title="Acknowledgements could not be loaded" body={error} /> : loading && !data ? <p className="text-sm text-fg-muted">Loading…</p> : !data?.policies.length ? <EmptyState title="No policies need acknowledgement" body="Publish a policy with “Staff must acknowledge” ticked and it will appear here." /> : (
        <div className="grid gap-3">{data.policies.map((policy) => (
          <Panel key={policy.policyId} title={`${policy.title} (version ${policy.version})`} action={<Badge tone={policy.outstandingTotal ? "warning" : "success"}>{policy.acknowledged} of {policy.required}{policy.percent !== null ? ` · ${policy.percent}%` : ""}</Badge>}>
            {policy.outstandingTotal === 0 ? <p className="text-sm text-fg-secondary">Everyone has acknowledged this version.</p> : (
              <details><summary className="cursor-pointer text-sm font-medium">{policy.outstandingTotal} {policy.outstandingTotal === 1 ? "person has" : "people have"} not acknowledged yet</summary>
                <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">{policy.outstanding.map((person) => <li key={person.id}>{person.name} <span className="text-xs text-fg-muted">{person.number}</span></li>)}</ul>
                {policy.outstandingTotal > policy.outstanding.length && <p className="mt-2 text-xs text-fg-muted">Showing the first {policy.outstanding.length}.</p>}
              </details>)}
          </Panel>))}
        </div>)}
    </Page>
  );
}
