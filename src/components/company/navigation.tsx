"use client";
import * as React from "react";
import Link from "next/link";
import { Briefcase, Check, Home, Menu, MessagesSquare, PanelLeftClose, PanelLeftOpen, Plus, Search } from "lucide-react";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { destinationApps, destinationLabel, destinationOf, entryNav, foldedIntoLead, navGroups, overviewFolded, sidebarAreas } from "@/config/suite/apps";
import type { App, AppId, NavItem } from "@/config/suite/types";
import { iconFor } from "@/prototype/suite/icons";
import type { SuiteApps } from "@/prototype/suite/client";
import { useCompany } from "./context";
import { quickFor, type Quick } from "./quick-actions";

export const sidebarLabel = (app: App) => destinationLabel(app.id as AppId, app.name);
/** True when this application is the one open, or shares a sidebar entry with it. */
const inDestination = (entry: App, open: App | null) => !!open && (entry.id === open.id || !!destinationOf(entry.id)?.members.includes(open.id as AppId));
const SIDEBAR_KEY = "vardren:sidebar";

/** The application sidebar: every application the person can open, grouped by job. It folds to icons, and remembers that choice. */
export function Sidebar({ app }: { app: App | null }) {
  const { data, hrefFor } = useCompany();
  const [expanded, setExpanded] = React.useState(true);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved preference after hydration
  React.useEffect(() => { setExpanded(window.localStorage.getItem(SIDEBAR_KEY) !== "collapsed"); }, []);
  const toggle = () => { const next = !expanded; setExpanded(next); window.localStorage.setItem(SIDEBAR_KEY, next ? "expanded" : "collapsed"); };
  // Tablets always show the icon rail; labels need the room of a laptop screen.
  const wide = expanded ? "lg:inline" : "";
  const row = (key: string, label: string, Icon: React.ElementType, on: boolean, href: string) => (
    <Link key={key} href={href} title={label} aria-label={label} aria-current={on ? "page" : undefined}
      className={cn("relative flex h-8 w-full shrink-0 items-center justify-center gap-2.5 rounded-md text-sm transition-colors", expanded && "lg:justify-start lg:px-2.5", on ? "bg-surface-raised font-medium text-fg shadow-xs" : "text-fg-secondary hover:bg-surface-hover hover:text-fg")}>
      <Icon className={cn("size-4 shrink-0", on && "text-primary")} aria-hidden />
      <span className={cn("hidden truncate", wide)}>{label}</span>
    </Link>
  );
  const admin = data.apps.find((entry) => entry.id === "admin");
  return (
    <aside aria-label="Applications" className={cn("hidden shrink-0 flex-col gap-1 border-r border-border bg-surface px-2 py-2 transition-[width] md:flex", "w-[var(--rail-w)]", expanded && "lg:w-[var(--sidebar-w)]")}>
      <nav aria-label="Applications" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:none]">
        {row("home", "Today", Home, !app, hrefFor(null))}
        {sidebarAreas.map((area) => {
          const list = area.apps.map((id) => data.apps.find((entry) => entry.id === id)).filter((entry): entry is App => !!entry && !foldedIntoLead(entry.id, data.apps));
          if (!list.length) return null;
          return (
            <div key={area.id} role="group" aria-label={area.label ?? "Your work"} className="mt-1 grid gap-px border-t border-border pt-1">
              {area.label && <p className={cn("hidden px-2.5 pb-0.5 pt-1 text-2xs font-semibold uppercase tracking-wide text-fg-muted", wide)}>{area.label}</p>}
              {list.map((entry) => row(entry.id, sidebarLabel(entry), iconFor(entry.icon), inDestination(entry, app), hrefFor(entry.id, entryNav(entry))))}
            </div>
          );
        })}
      </nav>
      {admin && <div className="border-t border-border pt-1">{row("admin", sidebarLabel(admin), iconFor(admin.icon), app?.id === "admin", hrefFor("admin", entryNav(admin)))}</div>}
      <button type="button" onClick={toggle} aria-label={expanded ? "Collapse the sidebar" : "Expand the sidebar"} aria-expanded={expanded} className={cn("flex h-8 items-center justify-center gap-2.5 rounded-md text-sm text-fg-muted hover:bg-surface-hover hover:text-fg", expanded && "lg:justify-start lg:px-2.5")}>
        {expanded ? <PanelLeftClose className="size-4" aria-hidden /> : <PanelLeftOpen className="size-4" aria-hidden />}<span className={cn("hidden", wide)}>Collapse</span>
      </button>
    </aside>
  );
}

/** Sections as a contextual sidebar, grouped under short headings. Applications that share a sidebar entry (for example Command and Patrols) share one, each under its own name. */
export function SectionNav({ app, item }: { app: App; item: NavItem }) {
  const { data, hrefFor } = useCompany();
  const members = destinationApps(app, data.apps);
  if (members.reduce((sum, member) => sum + member.nav.length, 0) < 2) return null;
  return (
    <nav aria-label={`${sidebarLabel(app)} sections`} className="hidden w-[13.5rem] shrink-0 flex-col gap-3 overflow-y-auto border-r border-border bg-background px-2 py-3 lg:flex">
      {members.map((member, memberIndex) => (
        <div key={member.id} className="grid gap-3">
          {memberIndex > 0 && <p className="mt-1 border-t border-border px-2.5 pt-3 text-xs font-semibold text-fg">{member.name}</p>}
          {navGroups(member).map((group) => ({ ...group, items: group.items.filter((entry) => !overviewFolded(member.id, entry, data.apps)) })).filter((group) => group.items.length).map((group, index) => (
            <div key={group.label ?? `start-${index}`} role="group" aria-label={group.label ?? "Overview"} className="grid gap-px">
              {group.label && <p className="px-2.5 pb-0.5 text-2xs font-semibold uppercase tracking-wide text-fg-muted">{group.label}</p>}
              {group.items.map((entry) => { const on = member.id === app.id && entry.id === item.id; return (
                <Link key={entry.id} href={hrefFor(member.id, entry.id)} aria-current={on ? "page" : undefined} className={cn("flex h-8 w-full items-center rounded-md px-2.5 text-left text-sm transition-colors", on ? "bg-primary-subtle font-medium text-primary-subtle-foreground" : "text-fg-secondary hover:bg-surface-hover hover:text-fg")}><span className="truncate">{entry.label}</span></Link>); })}
            </div>))}
        </div>))}
    </nav>
  );
}

/** Phone navigation: attached to the bottom edge, clear of the home indicator, with "New" raised in the middle. */
export function MobileBar({ app, onMenu, onNew, onSearch }: { app: App | null; onMenu: () => void; onNew: () => void; onSearch: () => void }) {
  const { data, hrefFor } = useCompany();
  const workplace = data.apps.find((entry) => entry.id === "workplace");
  const messages = data.apps.find((entry) => entry.id === "communications");
  const tabClass = (on: boolean) => cn("relative flex h-[var(--bottom-nav-h)] min-w-14 flex-1 flex-col items-center justify-center gap-0.5 text-2xs font-medium transition-colors", on ? "text-primary" : "text-fg-muted");
  const inner = (label: string, Icon: React.ElementType, on: boolean) => <><Icon className="size-[22px]" strokeWidth={on ? 2.2 : 1.6} aria-hidden />{label}{on && <span aria-hidden className="absolute bottom-1 h-1 w-5 rounded-full bg-primary" />}</>;
  const link = (label: string, Icon: React.ElementType, on: boolean, href: string) => <Link key={label} href={href} aria-current={on ? "page" : undefined} className={tabClass(on)}>{inner(label, Icon, on)}</Link>;
  const button = (label: string, Icon: React.ElementType, on: boolean, run: () => void) => <button key={label} type="button" onClick={run} className={tabClass(on)}>{inner(label, Icon, on)}</button>;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-[var(--z-nav)] flex items-end border-t border-border bg-surface-raised px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      {link("Today", Home, !app, hrefFor(null))}
      {workplace ? link("My work", Briefcase, app?.id === "workplace", hrefFor("workplace", entryNav(workplace))) : button("Search", Search, false, onSearch)}
      <div className="grid flex-1 place-items-center"><button type="button" onClick={onNew} aria-label="New" className="-mt-6 mb-1 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-overlay ring-4 ring-surface-raised active:scale-95"><Plus className="size-6" aria-hidden /></button></div>
      {messages ? link("Messages", MessagesSquare, app?.id === "communications", hrefFor("communications", entryNav(messages))) : button("Search", Search, false, onSearch)}
      {button("Menu", Menu, !!app && app.id !== "workplace" && app.id !== "communications", onMenu)}
    </nav>
  );
}

/** Phone menu: every area the person can open, grouped the same way as the desktop sidebar. */
export function MenuSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data, hrefFor } = useCompany();
  const tile = (entry: App) => { const Icon = iconFor(entry.icon); return <Link key={entry.id} href={hrefFor(entry.id, entryNav(entry))} onClick={() => onOpenChange(false)} className="grid justify-items-center gap-1 rounded-lg border border-border bg-surface-raised p-3 text-center"><span className="grid size-10 place-items-center rounded-lg bg-primary-subtle text-primary"><Icon className="size-5" aria-hidden /></span><span className="text-xs font-medium leading-tight">{sidebarLabel(entry)}</span></Link>; };
  const admin = data.apps.find((entry) => entry.id === "admin");
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="bottom" title="Menu" description={data.organization.name}>
        <div className="grid gap-4 overflow-y-auto p-4">
          {sidebarAreas.map((area) => { const list = area.apps.map((id) => data.apps.find((entry) => entry.id === id)).filter((entry): entry is App => !!entry && !foldedIntoLead(entry.id, data.apps)); if (!list.length) return null; return (
            <section key={area.id} className="grid gap-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-fg-muted">{area.label ?? "Your work"}</h3><div className="grid grid-cols-3 gap-2">{list.map(tile)}</div></section>); })}
          {admin && <section className="grid gap-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Administration</h3><div className="grid grid-cols-3 gap-2">{tile(admin)}</div></section>}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** Phone list of an application's sections, in place of a strip of tabs that scrolls off the screen. */
export function SectionsSheet({ open, onOpenChange, app, item }: { open: boolean; onOpenChange: (open: boolean) => void; app: App | null; item: NavItem | null }) {
  const { data, hrefFor } = useCompany();
  if (!app) return null;
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="bottom" title={sidebarLabel(app)} description="Choose a section">
        <div className="grid gap-3 overflow-y-auto p-3">{destinationApps(app, data.apps).flatMap((member, memberIndex) => navGroups(member).map((group, index) => ({ member, memberIndex, group, index }))).map(({ member, memberIndex, group, index }) => (
          <div key={`${member.id}/${group.label ?? index}`} className="grid gap-1">
            {(group.label || (memberIndex > 0 && index === 0)) && <p className="px-4 text-xs font-semibold uppercase tracking-wide text-fg-muted">{memberIndex > 0 ? `${member.name}${group.label ? ` · ${group.label}` : ""}` : group.label}</p>}
            <ul className="grid gap-1">{group.items.map((entry) => { const on = member.id === app.id && entry.id === item?.id; return <li key={entry.id}><Link href={hrefFor(member.id, entry.id)} onClick={() => onOpenChange(false)} aria-current={on ? "page" : undefined} className={cn("flex h-12 w-full items-center justify-between rounded-lg px-4 text-left text-sm", on ? "bg-primary-subtle font-semibold text-fg" : "hover:bg-surface-hover")}>{entry.label}{on && <Check className="size-4 text-primary" aria-hidden />}</Link></li>; })}</ul>
          </div>))}</div>
      </DrawerContent>
    </Drawer>
  );
}

/** Phone list of the "New" jobs. */
export function NewSheet({ open, onOpenChange, data, onNew }: { open: boolean; onOpenChange: (open: boolean) => void; data: SuiteApps; onNew: (quick: Quick) => void }) {
  const quick = quickFor(data);
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="bottom" title="New" description="Start something new">
        {quick.length ? <ul className="grid gap-1 overflow-y-auto p-3">{quick.map((entry) => <li key={entry.label}><button type="button" onClick={() => { onOpenChange(false); onNew(entry); }} className="flex h-12 w-full items-center gap-3 rounded-lg px-4 text-left text-sm hover:bg-surface-hover"><span className="grid size-8 place-items-center rounded-md bg-primary-subtle text-primary"><entry.Icon className="size-4" aria-hidden /></span>{entry.label}</button></li>)}</ul>
          : <p className="p-5 text-sm text-fg-secondary">There is nothing you can create from here. Open a section from the menu to see what you can do there.</p>}
      </DrawerContent>
    </Drawer>
  );
}
