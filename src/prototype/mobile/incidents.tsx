"use client";
import { EvidenceLinks } from "../evidence/vault";
import { InvolvedRecords } from "../records/rms";
import * as React from "react";
import { useForm, Controller, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, AlertTriangle, Link2, FileLock2, Stethoscope, Eye, ChevronLeft, ChevronRight, Send, Trash2, Check, Undo2, MessagesSquare, Info, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { Ref, Timestamp } from "@/components/ui/ref";
import { PriorityBadge, RecordStateBadge, SyncBadge } from "@/components/ui/status";
import { Tabs, TabsContent, TabsList, TabsTrigger, Count } from "@/components/ui/tabs";
import { Timeline } from "@/components/patterns/timeline";
import { FileUpload } from "@/components/patterns/file-upload";
import { SubmissionConfirmation } from "@/components/patterns/states";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { toast } from "@/components/ui/toast";
import { services, dataSource } from "@/services";
import { incidentCategories, type IncidentCategory, type Incident, type LinkedRecord } from "@/services/mock/data/ops";
import { useVardren, D, R } from "../store";
import { Body, ScreenHeader, SectionTitle, Chips, Group, KV, ListRow } from "./kit";

export function IncidentList() {
  const s = useVardren();
  const [f, setF] = React.useState<"open" | "mine" | "review" | "all">("open");
  const list = s.incidents.filter((i) => (f === "all" ? true : f === "open" ? i.status !== "closed" : f === "mine" ? i.reportedBy === D.me.name || i.assigned.includes(D.me.id) : i.state === "in-review"));
  return (
    <>
      <ScreenHeader title={s.terms.incidents} subtitle={`${s.site.name} and assigned`} actions={<Button size="sm" onClick={() => s.nav.push("incident-new")}><Plus /> New</Button>} />
      <Body>
        <Chips value={f} onChange={setF} options={[{ id: "open", label: "Open", count: s.incidents.filter((i) => i.status !== "closed").length }, { id: "mine", label: "Mine" }, { id: "review", label: "In review" }, { id: "all", label: "All" }]} />
        <div className="grid gap-2">
          {list.map((i) => <IncidentCard key={i.id} i={i} />)}
        </div>
      </Body>
    </>
  );
}

export function IncidentCard({ i }: { i: Incident }) {
  const s = useVardren();
  return (
    <button onClick={() => s.nav.push("incident", { id: i.id })} className="relative grid gap-1 soft-card p-3.5 text-left hover:border-border-strong">
      <span aria-hidden className={cn("absolute inset-y-3 left-0 w-[3px] rounded-r-full", i.priority === "critical" ? "bg-critical" : i.priority === "urgent" ? "bg-warning" : "bg-transparent")} />
      <span className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-wide text-fg-muted">{i.category} · {i.sub}</span>
      <span className="font-semibold">{i.title}</span>
      <span className="text-xs text-fg-muted"><Ref>{i.ref}</Ref> · <Timestamp iso={i.reportedAt} /> · {i.zone}</span>
      <span className="mt-1.5 flex flex-wrap gap-1.5"><PriorityBadge priority={i.priority} /><RecordStateBadge state={i.state === "returned" ? "returned" : i.state} />{i.linked.length > 0 && <Badge tone="outline"><Link2 /> {i.linked.length} linked</Badge>}{i.sync === "queued" && <SyncBadge state="queued" />}</span>
    </button>
  );
}

/* ---------- Linked record row with confidentiality controls ---------- */
function LinkedRow({ r, onOpen }: { r: LinkedRecord; onOpen: () => void }) {
  const s = useVardren();
  const [justify, setJustify] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const allowed = s.can(r.requires);
  const unlocked = s.justified.has(r.ref);
  if (r.access === "medical" && !allowed) {
    return (
      <div className="flex items-start gap-3 px-3.5 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-neutral-subtle"><Stethoscope className="size-[18px] text-fg-muted" /></span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">Medical assistance provided</p>
          <p className="text-xs text-fg-muted"><Ref>{r.ref}</Ref> · Patient information is held in Vardren Medical and is not visible to your role.</p>
        </div>
        <Badge tone="outline"><FileLock2 /> Clinical</Badge>
      </div>
    );
  }
  const needsJustify = r.access === "restricted" && allowed && !unlocked;
  return (
    <>
      <ListRow icon={r.access === "standard" ? Link2 : FileLock2} title={allowed ? r.title : `${r.type} (restricted)`}
        meta={<><span className="font-semibold uppercase">{r.type}</span> · <Ref>{r.ref}</Ref> · {r.by}</>}
        right={allowed ? <RecordStateBadge state={r.state} /> : <Badge tone="outline">No access</Badge>}
        onClick={!allowed ? undefined : needsJustify ? () => setJustify(true) : onOpen} />
      <Dialog open={justify} onOpenChange={setJustify}>
        <DialogContent>
          <DialogHeader><DialogTitle>Access justification required</DialogTitle><DialogDescription>{r.ref} is restricted. Your reason is recorded in the audit log with your name and the time.</DialogDescription></DialogHeader>
          <Field label="Reason for access" required hint="At least 10 characters."><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Supervisor review of incident" /></Field>
          <DialogFooter><Button variant="secondary" onClick={() => setJustify(false)}>Cancel</Button><Button disabled={reason.trim().length < 10} onClick={() => { s.setJustified((x) => new Set(x).add(r.ref)); s.log("Access justified", r.ref, reason); setJustify(false); onOpen(); }}>Record and open</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

const addable = [
  { label: "Notebook entry", go: "notebook-new" },
  { label: "Witness statement", app: "witness-statement" },
  { label: "Officer statement", app: "officer-statement" },
  { label: "Physical intervention", app: "physical-intervention" },
  { label: "Ejection report", app: "ejection" },
  { label: "Police liaison", app: "police-liaison" },
  { label: "Safeguarding report", app: "safeguarding" },
  { label: "Evidence", go: "evidence-new" },
  { label: "Medical record", medical: true },
];

export function IncidentDetail() {
  const s = useVardren();
  const i = s.incidents.find((x) => x.id === s.screen.params?.id)!;
  const [addOpen, setAddOpen] = React.useState(false);
  const [preview, setPreview] = React.useState<LinkedRecord | null>(null);
  const [review, setReview] = React.useState<"approve" | "return" | null>(null);
  const [note, setNote] = React.useState("");
  if (!i) return null;
  const site = D.sites.find((x) => x.id === i.siteId)!;
  const subs = s.submissions.filter((x) => x.incidentRef === i.ref && !i.linked.some((l) => l.ref === x.ref));
  const linked: LinkedRecord[] = [...i.linked, ...subs.map((x) => ({ id: x.id, type: x.title, ref: x.ref, title: x.title, by: D.me.name, access: "standard" as const, state: x.state === "submitted" ? "submitted" as const : "draft" as const }))];
  return (
    <>
      <ScreenHeader title={i.ref} subtitle={`${i.category} · ${i.sub}`} actions={<Button size="icon" variant="ghost" aria-label="Incident conversation" onClick={() => s.nav.push("chat", { id: "ch-inc", incident: i.ref })}><MessagesSquare /></Button>} />
      <Body>
        <div className="grid gap-2">
          <h2 className="text-xl font-semibold">{i.title}</h2>
          <div className="flex flex-wrap gap-1.5"><PriorityBadge priority={i.priority} /><RecordStateBadge state={i.state === "returned" ? "returned" : i.state} /><Badge tone="outline">{i.discipline}</Badge></div>
        </div>
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="linked">Linked records <Count>{linked.length}</Count></TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="grid gap-4">
            <p className="text-md leading-relaxed">{i.summary}</p>
            <Group>
              <KV k="Reported" v={<Timestamp iso={i.reportedAt} withDate className="text-sm text-fg" />} />
              <KV k="Reported by" v={i.reportedBy} />
              <KV k={s.terms.site} v={site.name} />
              <KV k="Location" v={i.zone} />
              <KV k="Assigned" v={i.assigned.length ? i.assigned.map((id) => s.staff.find((p) => p.id === id)?.callsign).join(", ") : "Unassigned"} />
              {i.police && <KV k="Police ref" v={i.police} mono />}
            </Group>
            <InvolvedRecords eventRef={i.ref} />
            <EvidenceLinks recordRef={i.ref} recordType="Incident" incidentRef={i.ref} />
            {s.can("ops.supervise") && i.state !== "approved" && i.state !== "closed" && (
              <section className="grid gap-2 rounded-lg border border-primary/30 bg-primary-subtle/50 p-3">
                <SectionTitle>Supervisor review</SectionTitle>
                <p className="text-sm text-fg-secondary">Check the account, linked records and evidence before approving.</p>
                <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => setReview("return")}><Undo2 /> Return</Button><Button onClick={() => setReview("approve")}><Check /> Approve</Button></div>
              </section>
            )}
          </TabsContent>
          <TabsContent value="linked" className="grid gap-3">
            <p className="text-sm text-fg-secondary">All records share reference <Ref>{i.ref}</Ref>. Each keeps its own permissions and confidentiality.</p>
            <Group>{linked.map((r) => <LinkedRow key={r.id} r={r} onOpen={() => setPreview(r)} />)}</Group>
            <Button variant="secondary" onClick={() => setAddOpen(true)}><Plus /> Add linked record</Button>
          </TabsContent>
          <TabsContent value="timeline">
            <Timeline items={i.timeline.map((t, k) => ({ id: String(k), at: t.at, title: t.text, author: t.by }))} />
          </TabsContent>
        </Tabs>
      </Body>
      <Drawer open={addOpen} onOpenChange={setAddOpen}>
        <DrawerContent side="bottom" title="Add linked record" description={`The new record will carry reference ${i.ref}.`}>
          <div className="grid gap-px bg-border p-px">
            {addable.map((a) => {
              const disabled = a.medical && !s.can("medical.firstaid");
              return (
                <button key={a.label} disabled={disabled} onClick={() => {
                  setAddOpen(false);
                  if (a.go) s.nav.push(a.go, { incident: i.ref });
                  else if (a.app) s.nav.push("app", { appId: a.app, mode: "new", incident: i.ref });
                  else s.nav.push(s.can("medical.clinical") ? "eprf" : "app", s.can("medical.clinical") ? { id: "new", incident: i.ref } : { appId: "first-aid", mode: "new", incident: i.ref });
                }} className="flex min-h-12 items-center justify-between bg-surface px-5 text-left text-sm hover:bg-surface-hover disabled:opacity-50">
                  {a.label}{disabled ? <span className="text-xs text-fg-muted">Requires first aid qualification</span> : <ChevronRight className="size-4 text-fg-muted" />}
                </button>
              );
            })}
          </div>
        </DrawerContent>
      </Drawer>
      <Drawer open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DrawerContent side="bottom" title={preview?.title ?? ""} description={preview ? `${preview.type} · ${preview.ref}` : ""}>
          {preview && (
            <div className="grid gap-3 p-5 text-sm">
              {preview.access === "medical" && <div className="flex items-center gap-2 rounded-md bg-primary-subtle p-2 text-primary-subtle-foreground"><FileLock2 className="size-4" /> Clinical record. Viewing is audited.</div>}
              <Group><KV k="Author" v={preview.by} /><KV k="Status" v={<RecordStateBadge state={preview.state} />} /><KV k="Access" v={preview.access} /></Group>
              {preview.access === "medical" ? <Button disabled={!s.clinicalReports.some((report) => report.ref === preview.ref)} onClick={() => { setPreview(null); s.nav.push("eprf", { id: preview.ref }); }}><Stethoscope /> Open in Vardren Medical</Button> :
                <p className="text-fg-secondary">Open linked forms from their application to view their saved contents.</p>}
            </div>
          )}
        </DrawerContent>
      </Drawer>
      <Dialog open={!!review} onOpenChange={(o) => !o && setReview(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{review === "approve" ? "Approve incident" : "Return for more detail"}</DialogTitle><DialogDescription>{review === "approve" ? "Approval locks the incident report. Linked records keep their own review status." : "The reporting officer will be notified with your note."}</DialogDescription></DialogHeader>
          <Field label="Note" required={review === "return"}><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <DialogFooter><Button variant="secondary" onClick={() => setReview(null)}>Cancel</Button>
            <Button disabled={review === "return" && !note} onClick={() => {
              s.setIncidents((xs) => xs.map((x) => (x.id === i.id ? { ...x, state: review === "approve" ? "approved" : "returned", timeline: [...x.timeline, { at: new Date().toISOString(), text: review === "approve" ? "Approved by supervisor" : `Returned: ${note}`, by: D.me.name }] } : x)));
              s.log(review === "approve" ? "Approved" : "Returned", i.ref, note); toast({ tone: "success", title: review === "approve" ? "Incident approved" : "Returned to officer" }); setReview(null); setNote("");
            }}>{review === "approve" ? "Approve" : "Return"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ================= NEW INCIDENT WIZARD (React Hook Form + Zod) ================= */
const schema = z.object({
  category: z.string().min(1, "Choose a category"),
  sub: z.string().min(1, "Choose a type"),
  priority: z.enum(["routine", "urgent", "critical"]),
  occurred: z.string().min(1, "Enter when it happened"),
  zone: z.string().min(1),
  exact: z.string().min(2, "Describe the exact location"),
  persons: z.array(z.object({ role: z.string(), description: z.string() })),
  property: z.string().optional(),
  value: z.string().optional(),
  narrative: z.string().min(30, "Describe what happened in at least 30 characters"),
  actions: z.array(z.string()),
  witnesses: z.array(z.object({ name: z.string(), contact: z.string() })),
  police: z.boolean(),
  policeRef: z.string().optional(),
  outcome: z.string().min(1, "Choose an outcome"),
});
type V = z.infer<typeof schema>;
const steps = ["Classification", "When and where", "Persons", "Property", "Account", "Actions", "Evidence", "Witnesses", "Police", "Outcome", "Review"] as const;
const stepFields: Record<number, (keyof V)[]> = { 0: ["category", "sub", "priority"], 1: ["occurred", "zone", "exact"], 4: ["narrative"], 9: ["outcome"] };

export function IncidentNew() {
  const s = useVardren();
  const fromNote = s.notebook.find((n) => n.id === s.screen.params?.fromNote);
  const [step, setStep] = React.useState(0);
  const [done, setDone] = React.useState<{ ref: string; state: "queued" | "delivered" } | null>(null);
  const localNow = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const { control, register, handleSubmit, watch, trigger, setValue, reset, formState: { errors } } = useForm<V>({
    resolver: zodResolver(schema), mode: "onTouched",
    defaultValues: { category: fromNote ? "Crime" : "", sub: "", priority: "routine", occurred: fromNote ? fromNote.at.slice(0, 16) : localNow, zone: s.site.zones[0], exact: fromNote?.location.split(", ").slice(1).join(", ") ?? "", persons: [], property: "", value: "", narrative: fromNote?.text ?? "", actions: [], witnesses: [], police: false, policeRef: "", outcome: "" },
  });
  const DRAFT = "vardren.incident-draft";
  const [savedAt, setSavedAt] = React.useState<string | null>(null);
  const restored = React.useRef(false);
  React.useEffect(() => {
    if (fromNote) { restored.current = true; return; }
    try { const raw = JSON.parse(window.localStorage.getItem(DRAFT) ?? "null"); if (raw?.values && raw.siteId === s.siteId) { reset(raw.values); if (typeof raw.step === "number") setStep(raw.step); toast({ title: "Draft restored", description: "Your unsent incident was saved on this device." }); } } catch { /* corrupt draft is ignored */ }
    restored.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const persons = useFieldArray({ control, name: "persons" });
  const witnesses = useFieldArray({ control, name: "witnesses" });
  const v = watch();
  React.useEffect(() => {
    if (!restored.current || done || fromNote) return;
    const timer = window.setTimeout(() => {
      try { window.localStorage.setItem(DRAFT, JSON.stringify({ siteId: s.siteId, step, values: v })); setSavedAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })); } catch { setSavedAt(null); }
    }, 800);
    return () => window.clearTimeout(timer);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const cat = v.category as IncidentCategory;
  const visibleSteps = steps.map((t, k) => ({ t, k })).filter(({ k }) => !(k === 3 && !["Crime", "Property"].includes(cat)));
  const idx = visibleSteps.findIndex((x) => x.k === step);

  const go = async (dir: 1 | -1) => {
    if (dir === 1 && stepFields[step] && !(await trigger(stepFields[step]))) return;
    const n = visibleSteps[idx + dir];
    if (n) setStep(n.k);
  };
  const submit = handleSubmit(async (vals) => {
    let ref: string;
    try { ref = dataSource === "api" ? await services.references.allocate("INC", s.site.id) : `INC-${s.site.code}-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90000) + 10000)}`; }
    catch (error) { toast({ tone: "critical", title: "Reference could not be issued", description: error instanceof Error ? error.message : "Check your connection and try again. Your draft is kept." }); return; }
    const st = dataSource === "api" ? "submitted" : await s.commit(ref, s.terms.incident);
    const inc: Incident = {
      id: ref, ref, category: vals.category as IncidentCategory, sub: vals.sub, title: `${vals.sub}, ${vals.zone}`, priority: vals.priority, siteId: s.siteId, zone: vals.zone,
      status: "open", state: "submitted", reportedAt: new Date(vals.occurred).toISOString(), reportedBy: D.me.name, discipline: vals.category === "Medical" ? "Medical" : "Security",
      summary: vals.narrative, assigned: [D.me.id], police: vals.police ? vals.policeRef || "Requested" : undefined, sync: st === "queued" ? "queued" : "synced",
      linked: fromNote ? [{ id: "nb", type: "Notebook entry", ref: fromNote.ref, title: "Pocket notebook", by: D.me.name, access: "standard", state: "finalised" }] : [],
      timeline: [{ at: new Date().toISOString(), text: fromNote ? `Created from notebook entry ${fromNote.ref}` : "Incident created", by: D.me.name }],
    };
    try {
      const saved = await services.incidents.create(inc);
      s.setIncidents((xs) => [saved, ...xs]);
    } catch (error) {
      toast({ tone: "critical", title: "Incident not submitted", description: error instanceof Error ? error.message : "Check your connection and try again." });
      return;
    }
    // Link people to Vardren Records where they match an existing record; flag the rest for the reviewer.
    const roleMap: Record<string, string> = { Subject: "Subject", Victim: "Complainer", Witness: "Witness", Staff: "Staff member", Other: "Reporting person" };
    const linkedRefs: string[] = [];
    vals.persons.forEach((pp) => { const m = s.records.find((r) => r.kind === "person" && !r.mergedInto && pp.description.trim().length > 2 && R.matchScore(pp.description.split(/[,.]/)[0], r) > 0); if (m) linkedRefs.push(m.ref); if (m) s.setRecords((xs) => xs.map((x) => (x.ref === m.ref ? { ...x, involvements: [...x.involvements, { recordRef: ref, recordType: "Incident", role: roleMap[pp.role] as never, at: new Date().toISOString(), summary: inc.title }] } : x))); });
    const unlinked = vals.persons.length - linkedRefs.length;
    s.setReviews((xs) => [{ id: `rv-${ref}`, recordRef: ref, recordType: "Incident", title: inc.title, by: D.me.name.replace(/^(\w)\w+ /, "$1. "), submitted: new Date().toISOString(), siteId: s.siteId, state: "awaiting", checks: [
      ...(linkedRefs.length ? [`Linked to ${linkedRefs.join(", ")} in Vardren Records`] : []),
      ...(unlinked > 0 ? [`${unlinked} person${unlinked > 1 ? "s" : ""} not linked to Vardren Records`] : vals.persons.length ? [] : ["No people linked"]),
      vals.police ? `Police informed (${vals.policeRef || "ref to follow"})` : "Police not informed",
    ] }, ...xs]);
    if (fromNote) s.setNotebook((xs) => xs.map((n) => (n.id === fromNote.id ? { ...n, incidentRef: ref } : n)));
    try { window.localStorage.removeItem(DRAFT); } catch { /* nothing to clear */ }
    s.log("Created", ref);
    setDone({ ref, state: st === "queued" ? "queued" : "delivered" });
  });

  if (done) return (<><ScreenHeader title="Incident" back={false} /><SubmissionConfirmation state={done.state} reference={done.ref} onDone={() => s.nav.replace("incident", { id: done.ref })} /></>);

  return (
    <>
      <ScreenHeader title={`New ${s.terms.incident.toLowerCase()}`} subtitle={fromNote ? `From notebook ${fromNote.ref}. Nothing to re-enter.` : `${s.site.name} · drafts are kept on this device`} />
      <Body>
        <div className="grid gap-1.5">
          <div className="flex justify-between text-xs text-fg-muted"><span>Step {idx + 1} of {visibleSteps.length}: {steps[step]}</span><span>{savedAt ? `Draft saved ${savedAt}` : "Not yet saved"}</span></div>
          <div className="flex gap-0.5">{visibleSteps.map((x, k) => <span key={x.t} className={cn("h-1 flex-1 rounded-full", k < idx ? "bg-success" : k === idx ? "bg-primary" : "bg-neutral-subtle")} />)}</div>
        </div>

        {step === 0 && (
          <div className="grid gap-4">
            <Field label="Category" required error={errors.category?.message}>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(incidentCategories) as IncidentCategory[]).map((c) => (
                  <button type="button" key={c} onClick={() => { setValue("category", c, { shouldValidate: true }); setValue("sub", ""); }} aria-pressed={v.category === c}
                    className={cn("min-h-11 rounded-md border px-3 text-left text-sm", v.category === c ? "border-primary bg-primary-subtle font-medium text-primary-subtle-foreground" : "border-border bg-surface")}>{c}</button>
                ))}
              </div>
            </Field>
            {cat && (
              <Field label="Type" required error={errors.sub?.message} hint="Your organisation configures these types.">
                <div className="flex flex-wrap gap-1.5">{incidentCategories[cat].map((x) => <button type="button" key={x} onClick={() => setValue("sub", x, { shouldValidate: true })} aria-pressed={v.sub === x} className={cn("min-h-10 rounded-md border px-3 text-sm", v.sub === x ? "border-primary bg-primary-subtle text-primary-subtle-foreground" : "border-border bg-surface")}>{x}</button>)}</div>
              </Field>
            )}
            {cat === "Medical" && <div className="flex gap-2 rounded-md border border-primary/30 bg-primary-subtle p-3 text-sm text-primary-subtle-foreground"><Info className="mt-0.5 size-4 shrink-0" />Record only that medical assistance was provided. Patient details belong in Vardren Medical and are kept separately.</div>}
            {cat === "Safeguarding" && <div className="flex gap-2 rounded-md border border-warning/40 bg-warning-subtle p-3 text-sm text-warning-subtle-foreground"><ShieldAlert className="mt-0.5 size-4 shrink-0" />This incident will be restricted to safeguarding leads. If anyone is at immediate risk, call 999.</div>}
            <Field label="Priority" required>
              <div className="grid grid-cols-3 gap-1.5">{(["routine", "urgent", "critical"] as const).map((p) => <button type="button" key={p} onClick={() => setValue("priority", p)} aria-pressed={v.priority === p} className={cn("min-h-11 rounded-md border text-sm capitalize", v.priority === p ? (p === "critical" ? "border-critical bg-critical-subtle text-critical-subtle-foreground" : p === "urgent" ? "border-warning bg-warning-subtle text-warning-subtle-foreground" : "border-primary bg-primary-subtle text-primary-subtle-foreground") : "border-border bg-surface")}>{p}</button>)}</div>
            </Field>
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-4">
            <Field label="Date and time" required error={errors.occurred?.message} hint="Captured automatically."><Input type="datetime-local" className="font-mono" {...register("occurred")} /></Field>
            <Field label={s.terms.zone} required>
              <Controller control={control} name="zone" render={({ field }) => <div className="flex flex-wrap gap-1.5">{s.site.zones.map((z) => <button type="button" key={z} onClick={() => field.onChange(z)} aria-pressed={field.value === z} className={cn("min-h-10 rounded-md border px-3 text-sm", field.value === z ? "border-primary bg-primary-subtle" : "border-border bg-surface")}>{z}</button>)}</div>} />
            </Field>
            <Field label="Exact location" required error={errors.exact?.message}><Input {...register("exact")} placeholder="e.g. Outside unit 16" /></Field>
          </div>
        )}
        {step === 2 && (
          <div className="grid gap-3">
            {persons.fields.map((p, k) => (
              <div key={p.id} className="grid gap-3 soft-card-sunken p-3">
                <div className="flex items-center justify-between"><span className="text-2xs font-semibold uppercase text-fg-muted">Person {k + 1}</span><button type="button" aria-label="Remove person" onClick={() => persons.remove(k)} className="grid size-8 place-items-center rounded-sm hover:bg-surface-hover"><Trash2 className="size-4" /></button></div>
                <Controller control={control} name={`persons.${k}.role`} render={({ field }) => <div className="flex flex-wrap gap-1.5">{["Subject", "Victim", "Witness", "Staff", "Other"].map((r) => <button type="button" key={r} onClick={() => field.onChange(r)} aria-pressed={field.value === r} className={cn("min-h-9 rounded-md border px-3 text-sm", field.value === r ? "border-primary bg-primary-subtle" : "border-border bg-surface")}>{r}</button>)}</div>} />
                <Textarea {...register(`persons.${k}.description`)} placeholder="Name if known, description, clothing" aria-label={`Person ${k + 1} description`} />
                <PersonMatch text={watch(`persons.${k}.description`)} />
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => persons.append({ role: "Subject", description: "" })}><Plus /> Add person</Button>
            <p className="text-xs text-fg-muted">Link to an existing person record after submission to avoid duplicating details.</p>
          </div>
        )}
        {step === 3 && (
          <div className="grid gap-4">
            <Field label="Property description"><Textarea {...register("property")} placeholder="Items, quantity, condition" /></Field>
            <Field label="Value (£)"><Input inputMode="decimal" className="font-mono" {...register("value")} /></Field>
          </div>
        )}
        {step === 4 && (
          <Field label="What happened" required error={errors.narrative?.message} hint="Facts in time order: what you saw, heard and did."><Textarea className="min-h-56" {...register("narrative")} /></Field>
        )}
        {step === 5 && (
          <Controller control={control} name="actions" render={({ field }) => (
            <Field label="Officer actions">
              <div className="grid gap-1.5">{["Verbal advice given", "Asked to leave", "Detained pending police", "Physical intervention used", "First aid provided", "Area made safe", "CCTV requested", "Supervisor informed"].map((a) => {
                const on = field.value.includes(a);
                return <button type="button" key={a} onClick={() => field.onChange(on ? field.value.filter((x) => x !== a) : [...field.value, a])} aria-pressed={on} className={cn("flex min-h-11 items-center gap-2 rounded-md border px-3 text-left text-sm", on ? "border-primary bg-primary-subtle" : "border-border bg-surface")}>{on ? "✓" : "○"} {a}</button>;
              })}</div>
              {field.value.includes("Physical intervention used") && <p className="mt-2 rounded-md bg-warning-subtle p-2 text-sm text-warning-subtle-foreground">A physical intervention report will be required. You can add it as a linked record after submitting.</p>}
            </Field>
          )} />
        )}
        {step === 6 && <FileUpload hint="Photographs, CCTV and BWV references. Originals are hashed on upload." />}
        {step === 7 && (
          <div className="grid gap-3">
            {witnesses.fields.map((w, k) => (
              <div key={w.id} className="grid gap-2 soft-card-sunken p-3">
                <Input {...register(`witnesses.${k}.name`)} placeholder="Witness name" aria-label="Witness name" />
                <Input {...register(`witnesses.${k}.contact`)} placeholder="Contact (restricted)" aria-label="Witness contact" />
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => witnesses.append({ name: "", contact: "" })}><Plus /> Add witness</Button>
          </div>
        )}
        {step === 8 && (
          <div className="grid gap-3">
            <Controller control={control} name="police" render={({ field }) => <label className="flex items-center justify-between rounded-md border border-border bg-surface p-3 text-sm">Police involved<Switch checked={field.value} onCheckedChange={field.onChange} /></label>} />
            {v.police && <Field label="Police reference"><Input className="font-mono" {...register("policeRef")} placeholder="If provided" /></Field>}
            <p className="text-xs text-fg-muted">Vardren does not connect to police systems. Record only what police have told you.</p>
          </div>
        )}
        {step === 9 && (
          <Controller control={control} name="outcome" render={({ field }) => (
            <Field label="Outcome" required error={errors.outcome?.message}>
              <div className="grid gap-1.5">{["Resolved on site", "Person left voluntarily", "Handed to police", "Referred to medical", "Ongoing", "No further action"].map((o) => <button type="button" key={o} onClick={() => field.onChange(o)} aria-pressed={field.value === o} className={cn("min-h-11 rounded-md border px-3 text-left text-sm", field.value === o ? "border-primary bg-primary-subtle" : "border-border bg-surface")}>{o}</button>)}</div>
            </Field>
          )} />
        )}
        {step === 10 && (
          <div className="grid gap-3">
            <Group>
              <KV k="Category" v={`${v.category} · ${v.sub}`} /><KV k="Priority" v={<PriorityBadge priority={v.priority} />} /><KV k="When" v={v.occurred.replace("T", " ")} mono /><KV k="Where" v={`${v.zone}, ${v.exact}`} />
              <KV k="Persons" v={v.persons.length || "None"} /><KV k="Witnesses" v={v.witnesses.length || "None"} /><KV k="Police" v={v.police ? v.policeRef || "Yes" : "No"} /><KV k="Outcome" v={v.outcome} />
            </Group>
            <div className="soft-card p-3 text-sm">{v.narrative}</div>
            <p className="text-xs text-fg-muted">Submitting sends this report to your supervisor for review. {!s.online && "You are offline: it will be saved on this device and queued."}</p>
          </div>
        )}

        <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-border bg-surface/95 px-4 py-3">
          <Button variant="secondary" size="lg" onClick={() => go(-1)} disabled={idx === 0} aria-label="Previous step"><ChevronLeft /></Button>
          {step === 10 ? <Button size="lg" block onClick={submit}><Send /> {s.online ? "Submit for review" : "Save and queue"}</Button> : <Button size="lg" block onClick={() => go(1)}>Continue <ChevronRight /></Button>}
        </div>
      </Body>
    </>
  );
}
export { AlertTriangle, Eye };

/** Shows a possible Vardren Records match while the officer types a person's name, so the same person is not recorded twice. */
function PersonMatch({ text }: { text?: string }) {
  const s = useVardren();
  const q = (text ?? "").split(/[,.]/)[0];
  if (q.trim().length < 4) return null;
  const m = s.records.filter((r) => r.kind === "person" && !r.mergedInto && R.matchScore(q, r) > 0).slice(0, 2);
  if (!m.length) return null;
  return <p className="rounded-md bg-warning-subtle px-3 py-2 text-xs text-warning-subtle-foreground">Possible match in Vardren Records: {m.map((r) => <b key={r.ref} className="font-mono">{r.ref} </b>)}It will be linked when you submit.</p>;
}
