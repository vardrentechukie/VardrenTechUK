"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { plans } from "@/domain/plans";
import { validSupportReason } from "@/domain/platform/security";
import { isCompanyAddress } from "@/domain/tenant-address";

const selectClass = "h-10 rounded-md border border-border bg-surface-raised px-2 text-sm sm:h-8";

export function CreateCompanyDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (open: boolean) => void; onCreate: (input: { name: string; slug: string; plan: string; adminEmail?: string }) => Promise<void> }) {
  const [name, setName] = React.useState(""); const [slug, setSlug] = React.useState(""); const [touched, setTouched] = React.useState(false);
  const [plan, setPlan] = React.useState("standard"); const [email, setEmail] = React.useState(""); const [busy, setBusy] = React.useState(false);
  const auto = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 63);
  const valid = name.trim().length >= 2 && isCompanyAddress(slug) && (!email || /^\S+@\S+\.\S+$/.test(email));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}><DialogContent>
      <DialogHeader><DialogTitle>New company</DialogTitle><DialogDescription>Creates an isolated workspace. Add a first administrator to get a one-time invitation link.</DialogDescription></DialogHeader>
      <div className="grid gap-3">
        <label className="grid gap-1 text-sm font-medium">Company name<Input value={name} onChange={(event) => { setName(event.target.value); if (!touched) setSlug(auto(event.target.value)); }} placeholder="Northgate Security" /></label>
        <label className="grid gap-1 text-sm font-medium">Address<div className="flex items-center rounded-md border border-border bg-surface-sunken pl-2 font-mono text-sm text-fg-muted">/<Input value={slug} onChange={(event) => { setTouched(true); setSlug(auto(event.target.value)); }} className="border-0 bg-transparent font-mono" placeholder="northgate" /></div>
          {slug && !isCompanyAddress(slug) && <span className="text-xs font-normal text-critical-text">That address is reserved or too short.</span>}</label>
        <label className="grid gap-1 text-sm font-medium">Plan<select value={plan} onChange={(event) => setPlan(event.target.value)} className={`${selectClass} capitalize`}>{plans.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-medium">First administrator e-mail <span className="font-normal text-fg-muted">(optional)</span><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="manager@company.co.uk" /></label>
      </div>
      <DialogFooter><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button disabled={!valid} loading={busy} onClick={() => { setBusy(true); void onCreate({ name: name.trim(), slug, plan, adminEmail: email || undefined }).finally(() => setBusy(false)); }}>Create company</Button></DialogFooter>
    </DialogContent></Dialog>
  );
}

export function SupportDialog({ company, onClose, onCreate }: { company: { name: string } | null; onClose: () => void; onCreate: (minutes: number, note: string) => void }) {
  const [minutes, setMinutes] = React.useState(60); const [note, setNote] = React.useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the dialog's fields when it closes
  React.useEffect(() => { if (!company) { setMinutes(60); setNote(""); } }, [company]);
  return (
    <Dialog open={!!company} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent>
      <DialogHeader><DialogTitle>Support access to {company?.name}</DialogTitle><DialogDescription>Creates a one-time code. Whoever redeems it gets full administrator rights in this company until the time runs out. The company&apos;s own administrators can see them and everything they do.</DialogDescription></DialogHeader>
      <label className="grid gap-1 text-sm font-medium">Session length<select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} className={selectClass}>{[15, 30, 60, 120, 240].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></label>
      <label className="grid gap-1 text-sm font-medium">Why is it needed? <span className="font-normal text-fg-muted">(required, recorded and shown in the audit log)</span><Input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} placeholder="Ticket 1432, fixing site access" /></label>
      <DialogFooter><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!validSupportReason(note)} onClick={() => onCreate(minutes, note.trim())}>Create code</Button></DialogFooter>
    </DialogContent></Dialog>
  );
}

export function IssuedCodeDialog({ issued, onClose }: { issued: { code: string; company: string; sessionMinutes: number } | null; onClose: () => void }) {
  return (
    <Dialog open={!!issued} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent>
      <DialogHeader><DialogTitle>Support code for {issued?.company}</DialogTitle><DialogDescription>Shown once. Give it to one person. It must be used within 1 hour, works once, then opens a {issued?.sessionMinutes}-minute full-admin session.</DialogDescription></DialogHeader>
      <p className="select-all rounded-lg border border-border bg-surface-sunken p-3 text-center font-mono text-lg tracking-widest">{issued?.code}</p>
      <DialogFooter><Button onClick={onClose}>Done</Button></DialogFooter>
    </DialogContent></Dialog>
  );
}

export function SuspendDialog({ company, onClose, onConfirm }: { company: { name: string } | null; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = React.useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the dialog's fields when it closes
  React.useEffect(() => { if (!company) setReason(""); }, [company]);
  return (
    <Dialog open={!!company} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent>
      <DialogHeader><DialogTitle>Suspend {company?.name}?</DialogTitle><DialogDescription>Nobody in this company can sign in or use the workspace, and client chat links stop working, until you restore it. Nothing is deleted.</DialogDescription></DialogHeader>
      <label className="grid gap-1 text-sm font-medium">Reason (recorded in the audit trail)<Input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300} placeholder="Unpaid invoice, security review, requested by the company…" /></label>
      <DialogFooter><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="critical" disabled={reason.trim().length < 5} onClick={() => onConfirm(reason.trim())}>Suspend company</Button></DialogFooter>
    </DialogContent></Dialog>
  );
}
