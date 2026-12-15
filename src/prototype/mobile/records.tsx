"use client";
import * as React from "react";
import { UsersRound, Car, Radar, Ban, FolderLock, Eye, AlertTriangle, Check, X, Clock, FileLock2, MapPin, Plus, Camera, Briefcase, History, ShieldCheck, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Ref, Timestamp } from "@/components/ui/ref";
import { InfoStatusBadge, RestrictionBadge, ExpiryBadge } from "@/components/ui/status";
import { Timeline } from "@/components/patterns/timeline";
import { EvidencePreview } from "@/components/patterns/evidence-preview";
import { FileUpload } from "@/components/patterns/file-upload";
import { RestrictedState } from "@/components/patterns/states";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { useVardren, D } from "../store";
import { IntelDialog, useIntelDecision } from "../intel/intel-form";
import { Body, ScreenHeader, SectionTitle, Group, KV, ListRow, Chips } from "./kit";

function Gate({ cap, reason, children }: { cap: Parameters<ReturnType<typeof useVardren>["can"]>[0]; reason: string; children: React.ReactNode }) {
  const s = useVardren();
  if (s.can(cap)) return <>{children}</>;
  return <Body><RestrictedState reason={reason} onRequest={() => toast({ title: "Access request sent", description: "Your supervisor has been asked to review." })} /></Body>;
}

function Photo({ label }: { label: string }) {
  return (
    <div className="grid aspect-square w-24 shrink-0 place-items-center rounded-md border border-border bg-[repeating-linear-gradient(135deg,var(--surface-sunken)_0_8px,var(--neutral-subtle)_8px_16px)] text-center text-2xs text-fg-muted">
      <span><UsersRound className="mx-auto mb-1 size-6" />{label}</span>
    </div>
  );
}

/* ---------- Intelligence ---------- */
export function IntelFeed() {
  const s = useVardren();
  const [f, setF] = React.useState<"all" | "alerts" | "pending">("all");
  const [newOpen, setNewOpen] = React.useState(false);
  const list = s.intel.filter((x) => (f === "all" ? x.status === "approved" || s.can("intel.approve") : f === "alerts" ? x.kind === "Operational alert" : x.status === "pending"));
  return (
    <Gate cap="intel.read" reason="Intelligence is limited to authorised roles.">
      <ScreenHeader title="Intelligence" subtitle="Feed for your region and sites" actions={s.can("intel.write") ? <Button size="sm" onClick={() => setNewOpen(true)}><Plus /> New</Button> : undefined} />
      <IntelDialog open={newOpen} onOpenChange={setNewOpen} />
      <Body>
        <Chips value={f} onChange={setF} options={[{ id: "all", label: "Feed" }, { id: "alerts", label: "Alerts" }, ...(s.can("intel.approve") ? [{ id: "pending" as const, label: "Pending approval", count: s.intel.filter((x) => x.status === "pending").length }] : [])]} />
        {list.map((x) => (
          <button key={x.id} onClick={() => s.nav.push("intel-detail", { id: x.id })} className="grid gap-1 soft-card p-3.5 text-left hover:border-border-strong">
            <span className="flex items-center justify-between gap-2 text-2xs font-semibold uppercase tracking-wide text-fg-muted"><span>{x.kind} · <Ref className="normal-case">{x.ref}</Ref></span><Timestamp iso={x.at} /></span>
            <span className="font-semibold">{x.title}</span>
            <span className="line-clamp-2 text-sm text-fg-secondary">{x.body}</span>
            <span className="mt-1 flex flex-wrap gap-1"><InfoStatusBadge status={x.info} /><Badge tone="outline">Grade {x.grade}</Badge>{x.status === "pending" && <Badge tone="warning">Pending approval</Badge>}{x.restricted && <RestrictionBadge level="restricted" />}<Badge tone="neutral"><Clock /> Expires {x.expires}</Badge></span>
          </button>
        ))}
      </Body>
    </Gate>
  );
}
export function IntelDetail() {
  const s = useVardren();
  const decide = useIntelDecision();
  const x = s.intel.find((i) => i.id === s.screen.params?.id);
  if (!x) return <><ScreenHeader title="Intelligence" /><Body><p className="text-sm text-fg-muted">This item is no longer available.</p></Body></>;
  if (x.restricted && !s.can("ops.supervise")) return <><ScreenHeader title={x.ref} /><Body><RestrictedState reason="This intelligence has restricted distribution." /></Body></>;
  return (
    <>
      <ScreenHeader title={x.ref} subtitle={x.kind} />
      <Body>
        <h2 className="text-lg font-semibold">{x.title}</h2>
        <div className="flex flex-wrap gap-1"><InfoStatusBadge status={x.info} /><Badge tone="outline">Grade {x.grade}</Badge>{x.status === "pending" ? <Badge tone="warning">Pending approval</Badge> : x.status === "approved" ? <Badge tone="success">Approved</Badge> : <Badge tone="neutral">Rejected</Badge>}{x.restricted && <RestrictionBadge level="restricted" />}</div>
        <p className="whitespace-pre-wrap soft-card p-4 text-md leading-relaxed">{x.body}</p>
        <Group>
          <KV k="Source" v={x.source} /><KV k="Grade" v={`${x.grade} (source reliability / information assessment)`} /><KV k="Recorded" v={<Timestamp iso={x.at} withDate className="text-sm text-fg" />} />
          <KV k="Review / expiry" v={x.expires} /><KV k="Distribution" v={x.distribution} />
        </Group>
        {s.can("intel.approve") && x.status === "pending" && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => decide(x, "rejected")}><X /> Reject</Button>
            <Button onClick={() => decide(x, "approved")}><Check /> Approve</Button>
          </div>
        )}
      </Body>
    </>
  );
}

/* ---------- Exclusions ---------- */
export function Exclusions() {
  const s = useVardren();
  const [f, setF] = React.useState<"active" | "pending" | "expired">("active");
  return (
    <Gate cap="security.ops" reason="Exclusion records are limited to security roles.">
      <ScreenHeader title="Exclusions" subtitle="Scope and validity shown on every notice" />
      <Body>
        <Chips value={f} onChange={setF} options={[{ id: "active", label: "Active" }, { id: "pending", label: "Pending" }, { id: "expired", label: "Expired" }]} />
        {D.exclusions.filter((e) => (f === "expired" ? e.status === "expired" || e.status === "cancelled" : e.status === f)).map((e) => (
          <button key={e.id} onClick={() => s.nav.push("exclusion", { id: e.id })} className="grid gap-1 soft-card p-3.5 text-left hover:border-border-strong">
            <span className="text-2xs font-semibold uppercase tracking-wide text-fg-muted">Exclusion · <Ref className="normal-case">{e.ref}</Ref></span>
            <span className="font-semibold">{e.subject}</span>
            <span className="text-sm text-fg-secondary">{e.scope.join(", ")}</span>
            <span className="font-mono text-xs text-fg-muted">{e.start} → {e.end}</span>
            <span className="mt-1 flex gap-1">{e.status === "active" ? <Badge tone="success">Active</Badge> : e.status === "pending" ? <Badge tone="warning">Pending approval</Badge> : <Badge tone="neutral">Expired</Badge>}{e.breaches > 0 && <Badge tone="critical">{e.breaches} breach</Badge>}</span>
          </button>
        ))}
      </Body>
    </Gate>
  );
}
export function ExclusionDetail() {
  const s = useVardren();
  const e = D.exclusions.find((x) => x.id === s.screen.params?.id)!;
  const [cancel, setCancel] = React.useState(false);
  const [status, setStatus] = React.useState(e.status);
  return (
    <>
      <ScreenHeader title={e.ref} subtitle="Exclusion notice" />
      <Body>
        <div className={cn("rounded-lg border-2 p-4", status === "active" ? "border-success/50 bg-success-subtle" : "border-border bg-surface")}>
          <p className="text-2xs font-semibold uppercase tracking-wide text-fg-muted">Validity</p>
          <p className="font-mono text-lg">{e.start} → {e.end}</p>
          <p className="mt-2 text-2xs font-semibold uppercase tracking-wide text-fg-muted">Locations covered</p>
          <ul className="list-inside list-disc text-sm">{e.scope.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <Group>
          <KV k="Subject" v={<button className="text-link underline" onClick={() => { const p = D.persons.find((x) => x.ref === e.personRef); if (p) s.nav.push("record", { ref: p.ref }); }}>{e.subject}</button>} />
          <KV k="Reason" v={e.reason} /><KV k="Status" v={status} /><KV k="Notice served" v={e.served} /><KV k="Breaches" v={e.breaches} /><KV k="Linked" v={e.incidents.join(", ") || "None"} />
        </Group>
        {status === "active" && <Button size="lg" variant="critical-outline" onClick={() => s.nav.push("incident-new")}><AlertTriangle /> Report breach</Button>}
        {status === "pending" && s.can("ops.supervise") && <Button size="lg" onClick={() => { setStatus("active"); toast({ tone: "success", title: "Exclusion approved", description: "Serve the notice and record service." }); }}><Check /> Approve exclusion</Button>}
        {status === "active" && s.can("ops.supervise") && <Button variant="ghost" onClick={() => setCancel(true)}>Review or cancel</Button>}
        <ConfirmDialog open={cancel} onOpenChange={setCancel} title={`Cancel ${e.ref}?`} description="The exclusion ends immediately. The record and its history are kept." confirmLabel="Cancel exclusion" destructive typeToConfirm={e.ref} requireReason onConfirm={(r) => { setStatus("cancelled"); s.log("Exclusion cancelled", e.ref, r); toast({ tone: "success", title: "Exclusion cancelled" }); }} />
      </Body>
    </>
  );
}

/* ---------- Cases ---------- */
export function Cases() {
  const cases = [
    { ref: "CASE-2026-031", title: "Fragrance theft series, central region", owner: "A. Mensah", items: 14, status: "Open" },
    { ref: "CASE-2026-027", title: "Repeat trespass, Harbour Point loading bay", owner: "P. Sandhu", items: 6, status: "Open" },
    { ref: "CASE-2026-019", title: "Counterfeit accreditation, Winter Series", owner: "Event control", items: 9, status: "Closed" },
  ];
  return (
    <Gate cap="intel.write" reason="Case management is limited to investigators and supervisors.">
      <ScreenHeader title="Case management" />
      <Body><Group>{cases.map((c) => <ListRow key={c.ref} icon={Briefcase} title={c.title} meta={<><Ref>{c.ref}</Ref> · {c.owner} · {c.items} linked records</>} right={<Badge tone={c.status === "Open" ? "info" : "neutral"}>{c.status}</Badge>} onClick={() => toast({ title: c.ref, description: "Case view: linked incidents, persons, evidence and tasks." })} />)}</Group></Body>
    </Gate>
  );
}
export { UsersRound, Car, Radar, Ban, FolderLock, FileLock2 };
