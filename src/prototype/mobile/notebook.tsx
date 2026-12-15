"use client";
import { EvidenceLinks } from "../evidence/vault";
import { InvolvedRecords } from "../records/rms";
import * as React from "react";
import { FileSignature, Plus, Lock, PenLine, Camera, MapPin, Link2, ArrowRightLeft, Clock3, Filter, NotebookPen, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchField } from "@/components/ui/search-field";
import { Ref, Timestamp } from "@/components/ui/ref";
import { SyncBadge } from "@/components/ui/status";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useVardren, D, nextRef } from "../store";
import { Body, ScreenHeader, SectionTitle, Chips, Group, KV } from "./kit";
import { DictateButton } from "../forms/renderer";
import { SignaturePad } from "../forms/widgets";

/** Pronto notebook entry types. Every entry is stamped with date, time and location automatically. */
const entryTypes = ["Text entry", "Person", "Vehicle", "Location", "Organisation", "Property"] as const;
type EntryType = (typeof entryTypes)[number];
const typeFields: Record<Exclude<EntryType, "Text entry">, [string, string, boolean?][]> = {
  Person: [["surname", "Surname", true], ["forenames", "Forenames", true], ["dob", "Date of birth"], ["address", "Address"], ["description", "Description"], ["reason", "Reason for recording", true]],
  Vehicle: [["vrm", "Registration (VRM)", true], ["make", "Make"], ["model", "Model"], ["colour", "Colour"], ["occupants", "Occupants"], ["reason", "Reason for recording", true]],
  Location: [["place", "Place or address", true], ["grid", "Grid reference / what3words"], ["details", "What is there", true]],
  Organisation: [["name", "Organisation name", true], ["contact", "Contact name and number"], ["details", "Reason for recording", true]],
  Property: [["item", "Item", true], ["serial", "Serial or identifying marks"], ["value", "Value (£)"], ["owner", "Owner or finder"], ["disposal", "Where it is now", true]],
};
function composeEntry(t: EntryType, f: Record<string, string>) {
  const v = (k: string) => (f[k] ?? "").trim();
  switch (t) {
    case "Person": return `PERSON: ${v("surname").toUpperCase()}, ${v("forenames")}${v("dob") ? `, born ${v("dob")}` : ""}${v("address") ? `, of ${v("address")}` : ""}.${v("description") ? ` ${v("description")}.` : ""} ${v("reason")}`.trim();
    case "Vehicle": return `VEHICLE: ${v("vrm").toUpperCase()}${[v("colour"), v("make"), v("model")].filter(Boolean).length ? `, ${[v("colour"), v("make"), v("model")].filter(Boolean).join(" ")}` : ""}.${v("occupants") ? ` Occupants: ${v("occupants")}.` : ""} ${v("reason")}`.trim();
    case "Location": return `LOCATION: ${v("place")}${v("grid") ? ` (${v("grid")})` : ""}. ${v("details")}`.trim();
    case "Organisation": return `ORGANISATION: ${v("name")}${v("contact") ? `, contact ${v("contact")}` : ""}. ${v("details")}`.trim();
    case "Property": return `PROPERTY: ${v("item")}${v("serial") ? `, ${v("serial")}` : ""}${v("value") ? `, value £${v("value")}` : ""}.${v("owner") ? ` Owner or finder: ${v("owner")}.` : ""} Now: ${v("disposal")}.`.trim();
    default: return "";
  }
}

const categories = ["Observation", "Patrol", "Incident", "Briefing", "Shift", "Handover", "Conversation", "Other"];

export function Notebook() {
  const s = useVardren();
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState("All");
  const list = s.notebook.filter((n) => (cat === "All" || n.category === cat) && `${n.text} ${n.ref}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <ScreenHeader title="Pocket notebook" subtitle={`${D.me.name} · 05 Dec 2026 · ${s.notebook.length} entries`} actions={<Button size="sm" onClick={() => s.nav.push("notebook-new")}><Plus /> Entry</Button>} />
      <Body>
        <SearchField value={q} onValueChange={setQ} placeholder="Search entries" aria-label="Search notebook" />
        <Chips value={cat} onChange={setCat} options={["All", ...categories.slice(0, 6)].map((c) => ({ id: c, label: c }))} />
        <ol className="relative grid gap-3">
          <span aria-hidden className="absolute bottom-2 left-[19px] top-2 w-px bg-border" />
          {[...list].reverse().map((n) => (
            <li key={n.id} className="relative flex gap-3">
              <span className={cn("z-10 grid size-10 shrink-0 place-items-center rounded-full border bg-surface", n.state === "finalised" ? "border-border-strong" : "border-dashed border-warning")}>
                {n.state === "finalised" ? <Lock className="size-4 text-fg-muted" /> : <PenLine className="size-4 text-warning-text" />}
              </span>
              <button onClick={() => s.nav.push("notebook-entry", { id: n.id })} className="min-w-0 flex-1 soft-card p-3 text-left hover:border-border-strong">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Timestamp iso={n.at} className="text-sm text-fg" />
                  {n.recordedAt !== n.at && <span className="text-2xs text-fg-muted">recorded <Timestamp iso={n.recordedAt} className="text-2xs" /></span>}
                  <Badge tone="neutral">{n.category}</Badge>
                  {n.state === "draft" && <Badge tone="outline">Draft</Badge>}
                  {n.amendments.length > 0 && <Badge tone="warning">{n.amendments.length} amendment</Badge>}
                  {n.sync !== "synced" && <SyncBadge state={n.sync === "queued" ? "queued" : "local"} />}
                </span>
                <span className="mt-1 line-clamp-3 block text-sm text-fg">{n.text}</span>
                <span className="mt-1.5 flex items-center gap-3 text-xs text-fg-muted">
                  <Ref>{n.ref}</Ref>
                  <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{n.location}</span>
                  {n.photos > 0 && <span className="inline-flex items-center gap-1"><Camera className="size-3" />{n.photos}</span>}
                  {n.incidentRef && <span className="inline-flex items-center gap-1"><Link2 className="size-3" />{n.incidentRef}</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </Body>
    </>
  );
}

export function NotebookNew() {
  const s = useVardren();
  const [draftRef] = React.useState(() => nextRef(`NB-${D.me.collar || s.site.code}`));
  const [category, setCategory] = React.useState("Observation");
  const [etype, setEtype] = React.useState<EntryType>((s.screen.params?.type as EntryType) || "Text entry");
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [freeText, setText] = React.useState("");
  const structured = etype !== "Text entry";
  const missing = structured ? typeFields[etype].filter(([k, , req]) => req && !(fields[k] ?? "").trim()).length : 0;
  const text = structured ? (missing ? "" : composeEntry(etype, fields) + (freeText ? `\n\n${freeText}` : "")) : freeText;
  const [manual, setManual] = React.useState(false);
  const [time, setTime] = React.useState(() => new Date().toTimeString().slice(0, 5));
  const [zone, setZone] = React.useState(s.site.zones[0]);
  const [photos, setPhotos] = React.useState(0);
  const [incident, setIncident] = React.useState("none");
  const [signOpen, setSignOpen] = React.useState(false);
  const save = async (final: boolean, sig?: { data: string; at: string; by: string } | null) => {
    try {
    const now = new Date();
    const at = manual ? new Date(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}T${time}:00`).toISOString() : now.toISOString();
    const ref = draftRef;
    const sync = s.online ? "synced" : "queued";
    s.setNotebook((n) => [...n.filter((entry) => entry.ref !== ref), { id: ref, ref, at, recordedAt: now.toISOString(), category: structured ? etype : category, text, location: `${s.site.name}, ${zone}`, photos, signature: sig, state: final ? "finalised" : "draft", incidentRef: incident === "none" ? undefined : incident, amendments: [], sync }]);
    if (!s.online) s.setSync((q) => [{ id: ref, ref, label: "Notebook entry", state: "queued" }, ...q]);
    s.log(final ? "Finalised and signed" : "Draft saved", ref);
    await s.flushWrites();
    toast({ tone: final ? (s.online ? "success" : "warning") : "info", title: final ? (s.online ? "Entry finalised and signed" : "Entry finalised on this device") : "Draft saved", description: final ? `${ref} is now locked.${s.online ? "" : " It will sync when you reconnect."}` : `${ref} can be edited until finalised.` });
    s.nav.replace("notebook-entry", { id: ref });
    } catch (error) { toast({ tone: "critical", title: "Entry not saved", description: error instanceof Error ? error.message : "Retry sync before leaving." }); }
  };
  return (
    <>
      <ScreenHeader title="New notebook entry" subtitle={<>Recording time is captured automatically</>} />
      <Body>
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border" role="tablist" aria-label="Entry type">
          {entryTypes.map((t) => <button key={t} role="tab" aria-selected={etype === t} onClick={() => setEtype(t)} className={cn("min-h-11 px-2 text-sm", etype === t ? "bg-brand font-semibold text-white dark:bg-primary" : "bg-surface hover:bg-surface-hover")}>{t}</button>)}
        </div>
        <div className="grid grid-cols-3 gap-2 rounded-md bg-neutral-subtle px-3 py-2 font-mono text-2xs uppercase tracking-wide text-fg-secondary">
          <span>05 Dec 2026</span><span>{manual ? time : "Time: auto"}</span><span className="truncate text-right">GPS 55.8609 −4.2514</span>
        </div>
        {structured && <div className="grid gap-3">
          {typeFields[etype].map(([k, l, req]) => {
            const empty = req && !(fields[k] ?? "").trim();
            return <Field key={k} label={l} required={req}><Input value={fields[k] ?? ""} onChange={(e) => setFields({ ...fields, [k]: e.target.value })} className={cn(k === "vrm" || k === "surname" ? "uppercase" : "", empty && "border-warning bg-warning-subtle/60")} /></Field>;
          })}
        </div>}
        {!structured && <Field label="Category" required>
          <div className="flex flex-wrap gap-1.5">{categories.map((c) => <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={cn("min-h-10 rounded-md border px-3 text-sm", category === c ? "border-primary bg-primary-subtle text-primary-subtle-foreground" : "border-border bg-surface")}>{c}</button>)}</div>
        </Field>}
        <div className="grid gap-2 soft-card p-3">
          <div className="flex items-center justify-between text-sm"><span className="inline-flex items-center gap-2"><Clock3 className="size-4 text-fg-muted" /> Event time</span><span className="font-mono">{manual ? time : "Now (automatic)"}</span></div>
          <label className="flex items-center justify-between text-sm text-fg-secondary">Event happened earlier<Switch checked={manual} onCheckedChange={setManual} /></label>
          {manual && <Input type="time" className="font-mono" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Event time" />}
          {manual && <p className="text-xs text-fg-muted">Both the event time and the time you recorded it are kept.</p>}
        </div>
        <Field label={structured ? "Further notes" : "Entry"} htmlFor="nb-text" required={!structured} hint="Facts in time order. Tap the microphone to dictate.">
          <div className="relative"><Textarea id="nb-text" className={cn("pr-12", structured ? "min-h-20" : "min-h-40", !structured && !freeText && "border-warning bg-warning-subtle/60")} value={freeText} onChange={(e) => setText(e.target.value)} /><DictateButton onText={(t) => setText((x) => (x ? x + " " : "") + t)} /></div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Location" required>
            <Select value={zone} onValueChange={setZone}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{s.site.zones.map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}</SelectContent></Select>
          </Field>
          <Field label="Related incident">
            <Select value={incident} onValueChange={setIncident}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">None</SelectItem>{s.incidents.filter((i) => i.siteId === s.siteId).map((i) => <SelectItem key={i.id} value={i.ref}>{i.ref}</SelectItem>)}</SelectContent></Select>
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setPhotos((p) => p + 1)}><Camera /> Add photograph</Button>
          {Array.from({ length: photos }).map((_, i) => <span key={i} className="grid size-11 place-items-center rounded-md border border-border bg-surface-sunken"><ImageIcon className="size-4 text-fg-muted" /></span>)}
        </div>
        <div className="sticky bottom-0 -mx-4 grid grid-cols-2 gap-2 border-t border-border bg-surface/95 px-4 py-3">
          <Button variant="secondary" size="lg" disabled={!text} onClick={() => save(false)}>Save draft</Button>
          <Button size="lg" disabled={!text} onClick={() => setSignOpen(true)}><Lock /> Finalise</Button>
        </div>
      </Body>
      <SignDialog open={signOpen} onOpenChange={setSignOpen} onSign={(sig) => save(true, sig)} />
    </>
  );
}

function SignDialog({ open, onOpenChange, onSign }: { open: boolean; onOpenChange: (o: boolean) => void; onSign: (sig: { data: string; at: string; by: string } | null) => void }) {
  const [sig, setSig] = React.useState<{ data: string; at: string; by: string } | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Finalise and sign</DialogTitle><DialogDescription>Once finalised the entry is locked. Corrections can only be added as separate amendments.</DialogDescription></DialogHeader>
        <SignaturePad value={sig} onChange={setSig} signer={`${D.me.name} (${D.me.collar})`} />
        <DialogFooter><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={!sig} onClick={() => { onOpenChange(false); onSign(sig); }}>Finalise entry</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NotebookEntry() {
  const s = useVardren();
  const n = s.notebook.find((x) => x.id === s.screen.params?.id)!;
  const [amendOpen, setAmendOpen] = React.useState(false);
  const [amText, setAmText] = React.useState("");
  const [amReason, setAmReason] = React.useState("");
  const [signOpen, setSignOpen] = React.useState(false);
  if (!n) return null;
  const finalise = async (signature: { data: string; at: string; by: string } | null) => {
    try {
      s.setNotebook((xs) => xs.map((x) => x.id === n.id ? { ...x, state: "finalised", signature } : x));
      await s.flushWrites(); s.log("Finalised and signed", n.ref);
      toast({ tone: "success", title: "Entry finalised", description: `${n.ref} is now locked.` });
    } catch (error) { toast({ tone: "critical", title: "Finalisation not saved", description: error instanceof Error ? error.message : "Retry sync." }); }
  };
  return (
    <>
      <ScreenHeader title={n.ref} subtitle={`${n.category} · ${n.state === "finalised" ? "Finalised" : "Draft"}`} />
      <Body>
        {n.state === "finalised" && <div className="flex items-center gap-2 rounded-md bg-neutral-subtle px-3 py-2 text-sm text-neutral-subtle-foreground"><Lock className="size-4" /> Finalised and signed. This entry cannot be edited. Add an amendment to correct it.</div>}
        <div className="soft-card p-4">
          <p className="whitespace-pre-wrap text-md leading-relaxed">{n.text}</p>
        </div>
        <Group>
          <KV k="Event time" v={<Timestamp iso={n.at} withDate className="text-sm text-fg" />} />
          <KV k="Recorded" v={<Timestamp iso={n.recordedAt} withDate className="text-sm text-fg" />} />
          <KV k="Location" v={n.location} />
          <KV k="Photographs" v={n.photos || "None"} />
          <KV k="Incident" v={n.incidentRef ? <Ref>{n.incidentRef}</Ref> : "Not linked"} />
          <KV k="Officer" v={`${D.me.name} · ${D.me.collar}`} />
          <KV k="Sync" v={<SyncBadge state={n.sync === "synced" ? "synced" : n.sync === "queued" ? "queued" : "local"} />} />
        </Group>
        <InvolvedRecords eventRef={n.ref} recordType="Notebook entry" />
        <EvidenceLinks recordRef={n.ref} recordType="Notebook entry" incidentRef={n.incidentRef} />
        {n.amendments.length > 0 && (
          <section className="grid gap-2">
            <SectionTitle>Amendment history</SectionTitle>
            {n.amendments.map((a, i) => (
              <div key={i} className="rounded-md border border-dashed border-warning/50 bg-warning-subtle/40 p-3 text-sm">
                <p className="text-2xs font-semibold uppercase tracking-wide text-warning-text">Amendment {i + 1} · <Timestamp iso={a.at} withDate className="text-2xs" /></p>
                <p className="mt-1">{a.text}</p>
                <p className="mt-1 text-xs text-fg-muted">Reason: {a.reason}</p>
              </div>
            ))}
          </section>
        )}
        <div className="grid gap-2">
          {n.state === "draft" ? (
            <Button size="lg" onClick={() => setSignOpen(true)}><Lock /> Finalise and sign</Button>
          ) : (
            <Button size="lg" variant="secondary" onClick={() => setAmendOpen(true)}><PenLine /> Add amendment</Button>
          )}
          {n.incidentRef && n.state === "finalised" && <Button size="lg" variant="subtle" onClick={() => s.nav.push("app", { appId: "officer-statement", mode: "new", incident: n.incidentRef! })}><FileSignature /> Write officer statement from this</Button>}
          {!n.incidentRef && <Button size="lg" variant="subtle" onClick={() => s.nav.push("incident-new", { fromNote: n.id })}><ArrowRightLeft /> Convert to {s.terms.incident.toLowerCase()}</Button>}
          {n.incidentRef && <Button size="lg" variant="ghost" onClick={() => { const i = s.incidents.find((x) => x.ref === n.incidentRef); if (i) s.nav.push("incident", { id: i.id }); }}><Link2 /> Open {n.incidentRef}</Button>}
        </div>
      </Body>
      <Dialog open={amendOpen} onOpenChange={setAmendOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add amendment to {n.ref}</DialogTitle><DialogDescription>The original entry stays unchanged. Your amendment is recorded separately with your name and the time.</DialogDescription></DialogHeader>
          <Field label="Correction or addition" required><Textarea value={amText} onChange={(e) => setAmText(e.target.value)} /></Field>
          <Field label="Reason for amendment" required><Input value={amReason} onChange={(e) => setAmReason(e.target.value)} placeholder="e.g. Confirmed on CCTV review" /></Field>
          <DialogFooter><Button variant="secondary" onClick={() => setAmendOpen(false)}>Cancel</Button>
            <Button disabled={!amText || !amReason} onClick={() => { s.setNotebook((xs) => xs.map((x) => (x.id === n.id ? { ...x, amendments: [...x.amendments, { at: new Date().toISOString(), text: amText, reason: amReason }] } : x))); s.log("Amendment recorded", n.ref, amReason); setAmendOpen(false); setAmText(""); setAmReason(""); toast({ tone: "success", title: "Amendment recorded" }); }}>Record amendment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <SignDialog open={signOpen} onOpenChange={setSignOpen} onSign={finalise} />
    </>
  );
}
export { Filter, NotebookPen };
