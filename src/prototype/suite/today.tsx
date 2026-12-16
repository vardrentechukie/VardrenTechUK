"use client";
import * as React from "react";
import { AlertTriangle, BellRing, Check, Clock, LogIn, LogOut, Phone, PhoneCall, UserCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/patterns/states";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useNow } from "@/lib/use-now";
import { suite, useLoad } from "./client";
import { Page } from "./collection-view";
import { ShiftPanel, type Shift } from "./schedule";

type DutyState = "unfilled" | "upcoming" | "late" | "missed" | "on" | "check-late" | "off";
type DutyRow = {
  shiftId: string; reference: string; version: number; date: string; start: string; end: string; post: string | null; siteId: string | null; siteName: string | null;
  employeeId: string | null; name: string | null; phone: string | null; accepted: boolean; checkCallMinutes: number | null;
  bookedOnAt: string | null; bookedOffAt: string | null; checkCalls: { at: string; by: "officer" | "control"; note?: string | null }[]; alerted: boolean;
  state: DutyState; dueAt: number | null; lateMinutes: number; alert: boolean; startsAt: number; endsAt: number;
};
type Board = { now: number; today: string; canAct: boolean; canManage: boolean; rows: DutyRow[] };

const clock = (ms: number | string) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
const span = (minutes: number) => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;

const look: Record<DutyState, { label: string; badge: string; rail: string }> = {
  missed: { label: "Missed", badge: "bg-critical text-white", rail: "bg-critical" },
  late: { label: "Not booked on", badge: "bg-critical-subtle text-critical-text", rail: "bg-critical" },
  "check-late": { label: "Check call overdue", badge: "bg-critical-subtle text-critical-text", rail: "bg-critical" },
  unfilled: { label: "Unfilled", badge: "bg-critical-subtle text-critical-text", rail: "bg-critical/60" },
  upcoming: { label: "Due to book on", badge: "bg-surface-sunken text-fg-secondary", rail: "bg-border-strong" },
  on: { label: "On duty", badge: "bg-success-subtle text-success-text", rail: "bg-success" },
  off: { label: "Booked off", badge: "bg-surface-sunken text-fg-muted", rail: "bg-border" },
};

/** The live board for today: who should be on, who is, and what is overdue. Refreshes every 30 seconds. */
export function TodayBoard() {
  const now = useNow();
  const { data, error, loading, reload } = useLoad<Board>(() => suite("duty.board"), "duty");
  React.useEffect(() => { const timer = setInterval(reload, 30_000); return () => clearInterval(timer); }, [reload]);
  const [taking, setTaking] = React.useState<{ row: DutyRow; kind: "on" | "check" | "off" } | null>(null);
  const [cover, setCover] = React.useState<DutyRow | null>(null);
  const [filter, setFilter] = React.useState<"all" | "attention" | "on" | "later">("all");
  const rows = data?.rows ?? [];
  const attention = rows.filter((row) => ["missed", "late", "check-late", "unfilled"].includes(row.state));
  const groups = { attention, on: rows.filter((row) => row.state === "on"), later: rows.filter((row) => row.state === "upcoming"), off: rows.filter((row) => row.state === "off") };
  const shown = filter === "all" ? rows : groups[filter];
  const asShift = (row: DutyRow): Shift => ({ id: row.shiftId, reference: row.reference, status: row.employeeId ? (row.accepted ? "confirmed" : "assigned") : "open", version: row.version, employeeId: row.employeeId, siteId: row.siteId, date: row.date, start: row.start, end: row.end, kind: "", post: row.post, published: true });
  const pill = (key: typeof filter, label: string, count: number, tone?: string) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm", filter === key ? "bg-primary text-primary-foreground" : tone && count ? tone : "soft-pill text-fg-secondary")}><span className="font-semibold tabular-nums">{count}</span>{label}</button>;
  return (
    <Page title="Today" sub={`Who should be on duty, who has booked on, and any book-on or check call that is overdue. Control is alerted 15 minutes after anything is missed.${data ? ` Updated ${clock(now)}.` : ""}`}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
        {pill("all", "today", rows.length)}
        {pill("attention", "need attention", attention.length, "bg-critical-subtle text-critical-text")}
        {pill("on", "on duty", groups.on.length)}
        {pill("later", "due later", groups.later.length)}
      </div>
      {error ? <EmptyState title="The board could not be loaded" body={error} action={<Button variant="secondary" onClick={reload}>Try again</Button>} />
        : loading && !data ? <p className="text-sm text-fg-muted">Loading…</p>
        : !rows.length ? <EmptyState title="No shifts today" body="Published shifts for today appear here as the day goes on." />
        : !shown.length ? <EmptyState title="Nothing here" body={filter === "attention" ? "Everyone due on is booked on, and no check call is overdue." : "No shifts in this group."} />
        : <ul className="grid gap-2">{shown.map((row) => <DutyCard key={row.shiftId} row={row} now={now} canAct={!!data?.canAct} canManage={!!data?.canManage} onTake={(kind) => setTaking({ row, kind })} onCover={() => setCover(row)} />)}</ul>}
      {taking && <TakeDialog row={taking.row} kind={taking.kind} onClose={() => setTaking(null)} onDone={() => { setTaking(null); reload(); }} />}
      {cover && <ShiftPanel shift={asShift(cover)} siteName={cover.siteName ?? ""} nameOf={(id) => (id === cover.employeeId ? cover.name ?? "" : "")} canManage={!!data?.canManage} onClose={() => setCover(null)} onDone={() => { setCover(null); reload(); }} />}
    </Page>
  );
}

function DutyCard({ row, now, canAct, canManage, onTake, onCover }: { row: DutyRow; now: number; canAct: boolean; canManage: boolean; onTake: (kind: "on" | "check" | "off") => void; onCover: () => void }) {
  const style = look[row.state];
  const lateNow = row.dueAt ? Math.max(0, Math.floor((now - row.dueAt) / 60_000)) : row.lateMinutes;
  const detail = row.state === "late" ? `Due ${clock(row.startsAt)} · ${span(lateNow)} late`
    : row.state === "missed" ? `Shift ended ${clock(row.endsAt)} with no book-on`
    : row.state === "check-late" ? `Check call due ${clock(row.dueAt!)} · ${span(lateNow)} overdue`
    : row.state === "upcoming" ? `Books on at ${clock(row.startsAt)}${row.accepted ? "" : " · not yet accepted"}`
    : row.state === "on" ? `Booked on ${clock(row.bookedOnAt!)}${row.dueAt ? ` · next check call ${clock(row.dueAt)}` : row.checkCallMinutes ? "" : " · no check calls"}`
    : row.state === "off" ? `Booked off ${clock(row.bookedOffAt!)}`
    : `Starts ${clock(row.startsAt)} · nobody on it`;
  return (
    <li className="soft-card relative flex flex-wrap items-center gap-3 overflow-hidden p-3 pl-4">
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1.5", style.rail)} />
      {row.name ? <Avatar name={row.name} size={40} /> : <span className="grid size-10 place-items-center rounded-full bg-critical-subtle text-critical-text"><AlertTriangle className="size-5" /></span>}
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{row.name ?? "Unfilled shift"}<span className={cn("rounded-full px-2 py-0.5 text-2xs font-medium", style.badge)}>{style.label}</span>{row.alerted && <span className="inline-flex items-center gap-1 rounded-full bg-critical-subtle px-2 py-0.5 text-2xs font-medium text-critical-text"><BellRing className="size-3" />Control alerted</span>}</p>
        <p className="truncate text-xs text-fg-secondary">{[row.siteName, row.post].filter(Boolean).join(" · ") || "No site"} · {row.start}–{row.end}</p>
        <p className={cn("text-xs", ["late", "missed", "check-late"].includes(row.state) ? "font-medium text-critical-text" : "text-fg-muted")}>{detail}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {row.phone && <a href={`tel:${row.phone}`} className="soft-pill inline-flex h-9 items-center gap-1.5 px-3 text-sm"><Phone className="size-4" />Call</a>}
        {canAct && row.employeeId && (row.state === "late" || row.state === "upcoming" || row.state === "missed") && <Button size="sm" variant={row.state === "upcoming" ? "secondary" : "primary"} onClick={() => onTake("on")}><LogIn /> Mark booked on</Button>}
        {canAct && row.state === "check-late" && <Button size="sm" onClick={() => onTake("check")}><PhoneCall /> Log check call</Button>}
        {canAct && row.state === "on" && row.checkCallMinutes && <Button size="sm" variant="secondary" onClick={() => onTake("check")}><Check /> Log check call</Button>}
        {canAct && (row.state === "on" || row.state === "check-late") && <Button size="sm" variant="secondary" onClick={() => onTake("off")}><LogOut /> Book off</Button>}
        {canManage && (row.state === "unfilled" || row.state === "late" || row.state === "missed") && <Button size="sm" variant="secondary" onClick={onCover}><UserCheck /> Find cover</Button>}
      </div>
    </li>
  );
}

function TakeDialog({ row, kind, onClose, onDone }: { row: DutyRow; kind: "on" | "check" | "off"; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const title = kind === "on" ? "Mark booked on" : kind === "check" ? "Log a check call" : "Book off";
  const save = async () => {
    setBusy(true);
    try { await suite("duty.take", { shiftId: row.shiftId, kind, note }); toast({ title: kind === "on" ? `${row.name} booked on` : kind === "check" ? "Check call logged" : `${row.name} booked off` }); onDone(); }
    catch (caught) { toast({ title: "That didn't save", description: caught instanceof Error ? caught.message : undefined, tone: "critical" }); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>For {row.name} at {[row.siteName, row.post].filter(Boolean).join(", ") || "their site"}. Say how you confirmed it. The record shows it was taken by control.</DialogDescription></DialogHeader>
        <label className="grid gap-1 text-sm font-medium">How was this confirmed?<textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} placeholder="For example: phoned the officer at 07:20, on site and well" className="rounded-2xl border border-border-strong bg-surface p-3 text-sm font-normal" /></label>
        <DialogFooter><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={note.trim().length < 3} onClick={save}><Clock /> {title}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
