"use client";
import * as React from "react";
import {
  AlertTriangle, BookOpenText, Briefcase, CircleUser, Cloud, FileText, FolderOpen, Gavel, ListChecks, Lock, MapPin, NotebookPen, Package, Radar, Search,
  ShieldCheck, Users, Car, ClipboardList, Eye, FolderLock, Activity as ActivityIcon, LayoutGrid,
} from "lucide-react";
import { Ref, Timestamp } from "@/components/ui/ref";
import { PriorityBadge, SyncBadge } from "@/components/ui/status";
import { useVardren } from "../store";
import { Body, Group, ListRow, ScreenHeader, SectionTitle } from "./kit";

/** Records tab: one place to find, open or start any record. Search first, recent work second, registers third. */
export function RecordsHub() {
  const s = useVardren();
  const mine = s.incidents.filter((i) => i.siteId === s.siteId && i.status !== "closed").slice(0, 3);
  const drafts = s.notebook.filter((n) => n.state === "draft").slice(0, 3);
  const registers: { label: string; meta: string; Icon: React.ElementType; go: () => void; show: boolean }[] = [
    { label: s.terms.incidents, meta: "Report, review and follow up", Icon: AlertTriangle, go: () => s.nav.push("incidents"), show: true },
    { label: "Notebook", meta: "Your entries and drafts", Icon: NotebookPen, go: () => s.nav.push("notebook"), show: true },
    { label: "Occurrence book", meta: "Chronological site log", Icon: BookOpenText, go: () => s.nav.push("occurrence"), show: true },
    { label: "People", meta: "Persons of interest and flags", Icon: Users, go: () => s.nav.push("persons"), show: s.can("records.persons") || s.can("ops.core") },
    { label: "Vehicles", meta: "Registrations and markers", Icon: Car, go: () => s.nav.push("vehicles"), show: s.can("records.persons") || s.can("ops.core") },
    { label: "Property", meta: "Found and lost property", Icon: Package, go: () => s.nav.push("property"), show: true },
    { label: "Forms", meta: "Statements and smart forms", Icon: FileText, go: () => s.nav.push("forms"), show: true },
    { label: "Intelligence", meta: "Graded reports and alerts", Icon: Radar, go: () => s.nav.push("intel"), show: s.can("intel.read") },
    { label: "Exclusions", meta: "Notices and expiry", Icon: Gavel, go: () => s.nav.push("exclusions"), show: s.can("ops.supervise") || s.can("security.ops") || s.can("records.persons") },
    { label: "Evidence", meta: "Logged items and custody", Icon: FolderLock, go: () => s.nav.push("evidence"), show: s.can("evidence") },
    { label: "Cases", meta: "Investigations", Icon: Briefcase, go: () => s.nav.push("cases"), show: s.can("ops.supervise") || s.can("command") },
  ].filter((r) => r.show);
  return (
    <>
      <ScreenHeader title="Records" subtitle={s.site.name} back={false} />
      <Body>
        <button type="button" onClick={() => s.nav.push("search")} className="flex h-12 items-center gap-2 soft-card px-3 text-left text-sm text-fg-muted"><Search className="size-4" /> Search references, people, vehicles</button>
        {(mine.length > 0 || drafts.length > 0) && (
          <section className="grid gap-2">
            <SectionTitle>Recent</SectionTitle>
            <Group>
              {mine.map((i) => <ListRow key={i.id} icon={AlertTriangle} title={i.title} meta={<><Ref>{i.ref}</Ref> · <Timestamp iso={i.reportedAt} /></>} right={<PriorityBadge priority={i.priority} />} onClick={() => s.nav.push("incident", { id: i.id })} />)}
              {drafts.map((n) => <ListRow key={n.id} icon={NotebookPen} title={n.text} meta={<><Ref>{n.ref}</Ref> · Draft</>} right={n.sync !== "synced" ? <SyncBadge state={n.sync === "queued" ? "queued" : "local"} /> : null} onClick={() => s.nav.push("notebook-entry", { id: n.id })} />)}
            </Group>
          </section>
        )}
        <section className="grid gap-2">
          <SectionTitle>Registers</SectionTitle>
          <Group>{registers.map(({ label, meta, Icon, go }) => <ListRow key={label} icon={Icon} title={label} meta={meta} onClick={go} />)}</Group>
        </section>
      </Body>
    </>
  );
}

/** More tab: everything that is not a daily record or a message. Account, device, work outside Today. */
export function More() {
  const s = useVardren();
  const queued = s.sync.length;
  const open = s.tasks.filter((t) => !t.done).length;
  const canDesk = s.can("reports") || s.can("admin") || s.can("ops.supervise") || s.can("command");
  return (
    <>
      <ScreenHeader title="More" subtitle={`${s.role.name} · ${s.site.name}`} back={false} />
      <Body>
        <section className="grid gap-2">
          <SectionTitle>Work</SectionTitle>
          <Group>
            <ListRow icon={ListChecks} title="Tasks" meta={open ? `${open} open` : "Nothing outstanding"} onClick={() => s.nav.push("tasks")} />
            <ListRow icon={FolderOpen} title="Shift folder" meta={s.unfinished.length ? `${s.unfinished.length} to finish` : "Nothing to finish"} onClick={() => s.nav.push("shift")} />
            <ListRow icon={ClipboardList} title="Briefings and handover" onClick={() => s.nav.push("briefings")} />
            <ListRow icon={MapPin} title="Site information" meta={s.site.name} onClick={() => s.nav.push("site-info")} />
            <ListRow icon={Eye} title="Patrols" onClick={() => s.nav.push("patrols")} />
          </Group>
        </section>
        <section className="grid gap-2">
          <SectionTitle>This device</SectionTitle>
          <Group>
            <ListRow icon={ActivityIcon} title="Activity and sync" meta={queued ? `${queued} waiting to sync` : "All synced"} onClick={() => s.nav.push("activity")} right={queued ? <SyncBadge state="queued" /> : <Cloud className="size-4 text-fg-muted" />} />
            <ListRow icon={LayoutGrid} title="All applications" onClick={() => s.nav.push("launcher")} />
            <ListRow icon={Lock} title="Lock now" meta="PIN required to continue" onClick={() => window.dispatchEvent(new Event("vardren:lock"))} />
          </Group>
        </section>
        <section className="grid gap-2">
          <SectionTitle>Account</SectionTitle>
          <Group>
            <ListRow icon={CircleUser} title="Profile and security" onClick={() => s.nav.push("profile")} />
            <ListRow icon={ShieldCheck} title="Set or change PIN" onClick={() => window.dispatchEvent(new Event("vardren:set-pin"))} />
            {canDesk && <ListRow icon={Briefcase} title="Vardren Desktop" meta="Operations workspace" onClick={() => s.setSurface("portal")} />}
            {(s.can("admin") || s.can("ops.supervise") || s.can("command")) && <ListRow icon={ShieldCheck} title="Vardren Admin" meta="Approvals, people and devices" onClick={() => s.setSurface("manage")} />}
          </Group>
        </section>
      </Body>
    </>
  );
}
