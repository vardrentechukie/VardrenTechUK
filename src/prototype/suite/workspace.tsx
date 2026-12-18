"use client";
import * as React from "react";
import { Home, Search, Bell, Briefcase, Check, ChevronDown, Menu, MessagesSquare, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/patterns/states";
import { toast } from "@/components/ui/toast";
import { useInstall } from "@/components/providers/pwa";
import { cn } from "@/lib/utils";
import { locate, placeAddress, workspaceEntryPaths, type Place } from "./location";
import { destinationApps, destinationLabel, destinationOf, entryNav, foldedIntoLead, navGroups, orderedNav, overviewApps, overviewFolded, resolveNav, sidebarAreas } from "@/config/suite/apps";
import type { App, AppId, NavItem } from "@/config/suite/types";
import { requestCreate } from "./intent";
import { suite, useLoad, type SuiteApps } from "./client";
import { DirectoryProvider } from "./directory";
import { CollectionView, Page } from "./collection-view";
import { ComplianceMatrix, Employees, LabourCosts, MyProfile, PayrollReview, Pipeline, Sites, Tiles, Timesheets, type Go } from "./views";
import { OpenShifts, Schedule, SitesAndCover } from "./schedule";
import { TodayBoard } from "./today";
import { MyCalendar } from "./calendar";
import { useAppHeader } from "@/lib/use-app-header";
import { navIdFor } from "./home";
import { TodayView } from "./today-page";
import { TheoBubble } from "./theo";
import { iconFor } from "./icons";
import { Applications } from "./applications";
import { Calibration, MyReviews } from "./reviews";
import { MyPolicies, PolicyCoverage } from "./policies";
import { ProbationView } from "./probation";
import { PeopleReport } from "./people-report";
import { CandidateData } from "./candidate-data";

export type LegacyRenderer = (section: string, tab?: string) => React.ReactNode;
export type Chrome = { siteSlot?: React.ReactNode; unread: number; onNotifications: () => void; onProfile: () => void; onSignOut: () => void };
type NavTo = (app: string | null, nav?: string) => void;

/** Where the workspace is for the current page address: /company/<application>/<section>, or a company's own address. */
function basePath() { return typeof window === "undefined" ? null : locate(window.location.pathname, window.location.search).base; }
function readPlace(): Place { return typeof window === "undefined" ? { app: null, nav: "" } : locate(window.location.pathname, window.location.search).place; }

export function SuiteWorkspace({ renderLegacy, openMobile, chrome }: { renderLegacy: LegacyRenderer; openMobile: (screen: string) => void; chrome: Chrome }) {
  const { data, error, loading, reload } = useLoad<SuiteApps>(() => suite("suite.apps"), "apps");
  const [place, setPlace] = React.useState<Place>({ app: null, nav: "" });
  const [sheet, setSheet] = React.useState<"" | "menu" | "sections" | "new">("");
  const [newKey, setNewKey] = React.useState(0);
  const [search, setSearch] = React.useState<{ open: boolean; q: string }>({ open: false, q: "" });
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the current place from the URL after hydration and on back/forward
  React.useEffect(() => { setPlace(readPlace()); const onPop = () => setPlace(readPlace()); window.addEventListener("popstate", onPop); return () => window.removeEventListener("popstate", onPop); }, []);
  // Signed in on /login, /prototype or /app: move to /company so every page has an address that can be bookmarked and refreshed.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the new address once after the move
  React.useEffect(() => { if (workspaceEntryPaths.includes(window.location.pathname)) { window.history.replaceState(null, "", "/company"); setPlace(readPlace()); } }, []);
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setSearch({ open: true, q: "" }); } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Give a first-time administrator an employee record of their own, so rostering, leave and the directory work from the first day.
  const bootstrapped = React.useRef(false);
  React.useEffect(() => { if (data && !data.employee && !bootstrapped.current) { bootstrapped.current = true; suite("suite.bootstrap").then(reload).catch(() => undefined); } }, [data, reload]);

  // Folded sections and shared overviews send people to the section that now holds them, whether they arrive by address or by a link in the app.
  const appsRef = React.useRef<App[]>([]);
  React.useEffect(() => { appsRef.current = data?.apps ?? []; }, [data]);
  React.useEffect(() => {
    if (!data || !place.app || !place.nav) return;
    const resolved = resolveNav(data.apps, place.app, place.nav);
    if (resolved.app === place.app && resolved.nav === place.nav) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- moves an address that has been folded into another section, once data says where it now lives
    setPlace(resolved);
    const base = basePath();
    if (base) window.history.replaceState(null, "", placeAddress(base, resolved.app, resolved.nav));
  }, [data, place]);
  const go = React.useCallback<NavTo>((rawApp, rawNav = "") => {
    const { app, nav } = rawApp && rawNav ? resolveNav(appsRef.current, rawApp, rawNav) : { app: rawApp, nav: rawNav };
    setPlace({ app, nav }); setSheet(""); setSearch((current) => ({ ...current, open: false }));
    const base = basePath();
    if (base) window.history.pushState(null, "", placeAddress(base, app, nav));
  }, []);

  if (error) return <div className="grid h-full place-items-center p-6"><EmptyState title="The workspace could not be loaded" body={error} action={<Button onClick={reload}>Try again</Button>} /></div>;
  if (loading && !data) return <div className="grid h-full place-items-center text-sm text-fg-muted">Loading your workspace…</div>;
  if (!data) return null;

  const app = data.apps.find((item) => item.id === place.app) ?? null;
  // "New" opens the right page and asks it to start its form. Re-opening the same page remounts it so the request is seen.
  const startNew = (quick: { app: string; nav: string; intent: string }) => { requestCreate(quick.intent); setNewKey((value) => value + 1); go(quick.app, quick.nav); };
  const item = app ? app.nav.find((entry) => entry.id === place.nav) ?? orderedNav(app)[0] : null;
  return (
    <DirectoryProvider home={data}>
      <div className="flex min-h-0 flex-1 gap-3 p-0 md:p-3">
        <Sidebar data={data} app={app} go={go} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          <TopBar data={data} app={app} item={item} chrome={chrome} onSearch={() => setSearch({ open: true, q: "" })} onSections={() => setSheet("sections")} onNew={startNew} />
          <div className="flex min-h-0 flex-1 gap-3">
            {app && item && <SideRail app={app} item={item} data={data} go={go} />}
            <main className="min-h-0 min-w-0 flex-1 overflow-y-auto pb-28 md:soft-panel md:pb-0">
              {app && item ? <AppView key={`${app.id}/${item.id}/${newKey}`} app={app} item={item} data={data} renderLegacy={renderLegacy} openMobile={openMobile} go={go} /> : <TodayView data={data} go={go} />}
            </main>
          </div>
        </div>
        {data.user.theo && <TheoBubble context={app ? `${sidebarLabel(app)}${item ? ` · ${item.label}` : ""}` : "Today"} />}
        <MobileBar data={data} app={app} go={go} onMenu={() => setSheet("menu")} onNew={() => setSheet("new")} />
        <MenuSheet open={sheet === "menu"} onOpenChange={(open) => setSheet(open ? "menu" : "")} data={data} go={go} />
        <SectionsSheet open={sheet === "sections"} onOpenChange={(open) => setSheet(open ? "sections" : "")} app={app} item={item} data={data} go={go} />
        <NewSheet open={sheet === "new"} onOpenChange={(open) => setSheet(open ? "new" : "")} data={data} onNew={startNew} />
        <SuiteSearch open={search.open} initial={search.q} onOpenChange={(open) => setSearch((current) => ({ ...current, open }))} data={data} go={go} />
      </div>
    </DirectoryProvider>
  );
}

const sidebarLabel = (app: App) => destinationLabel(app.id as AppId, app.name);
/** True when this application is the one open, or shares a sidebar entry with it. */
const inDestination = (entry: App, open: App | null) => !!open && (entry.id === open.id || !!destinationOf(entry.id)?.members.includes(open.id as AppId));
const SIDEBAR_KEY = "vardren:sidebar";

/** The sidebar: every application by name, grouped by job. It folds down to icons on smaller laptops, or when the person collapses it. */
function Sidebar({ data, app, go }: { data: SuiteApps; app: App | null; go: NavTo }) {
  const [expanded, setExpanded] = React.useState(true);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved preference after hydration
  React.useEffect(() => { setExpanded(window.localStorage.getItem(SIDEBAR_KEY) !== "collapsed"); }, []);
  const toggle = () => { const next = !expanded; setExpanded(next); window.localStorage.setItem(SIDEBAR_KEY, next ? "expanded" : "collapsed"); };
  const wide = expanded ? "lg:inline" : "";
  const row = (key: string, label: string, Icon: React.ElementType, on: boolean, run: () => void) => (
    <button key={key} type="button" title={label} aria-label={label} aria-current={on ? "page" : undefined} onClick={run}
      className={cn("relative flex h-[34px] w-full shrink-0 items-center justify-center gap-3 rounded-xl px-3 text-sm transition-colors", expanded && "lg:justify-start", on ? "bg-surface-raised font-medium text-fg shadow-xs" : "text-fg-secondary hover:bg-surface-hover hover:text-fg")}>
      <Icon className={cn("size-[18px] shrink-0", on && "text-primary")} aria-hidden />
      <span className={cn("hidden truncate", wide)}>{label}</span>
      {on && <span aria-hidden className="absolute -left-1 h-5 w-1 rounded-full bg-primary" />}
    </button>
  );
  const admin = data.apps.find((entry) => entry.id === "admin");
  return (
    <aside aria-label="Main navigation" className={cn("soft-panel hidden w-[4.5rem] shrink-0 flex-col gap-1 px-2 py-3 transition-[width] md:flex", expanded && "lg:w-60 lg:px-3")}>
      <div className={cn("mb-1 flex items-center justify-center gap-2", expanded && "lg:justify-between")}>
        <button type="button" onClick={() => go(null)} aria-label="Vardren home" className="flex min-w-0 items-center gap-2.5"><img src="/icons/icon-192.png" alt="" width={40} height={40} className="size-10 shrink-0 rounded-2xl shadow-xs" /><span className={cn("hidden min-w-0 text-left", expanded && "lg:grid")}><span className="truncate text-sm font-semibold">{data.organization.name}</span><span className="truncate text-2xs text-fg-muted">Vardren</span></span></button>
        <button type="button" onClick={toggle} aria-label={expanded ? "Collapse the sidebar" : "Expand the sidebar"} className={cn("hidden size-8 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-surface-hover hover:text-fg", expanded && "lg:grid")}><PanelLeftClose className="size-4" /></button>
      </div>
      {!expanded && <button type="button" onClick={toggle} aria-label="Expand the sidebar" className="mb-1 hidden h-8 w-full place-items-center rounded-full text-fg-muted hover:bg-surface-hover lg:grid"><PanelLeftOpen className="size-4" /></button>}
      <nav aria-label="Applications" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:none]">
        {row("home", "Today", Home, !app, () => go(null))}
        {sidebarAreas.map((area) => {
          const list = area.apps.map((id) => data.apps.find((entry) => entry.id === id)).filter((entry): entry is App => !!entry && !foldedIntoLead(entry.id, data.apps));
          if (!list.length) return null;
          return (
            <div key={area.id} role="group" aria-label={area.label ?? "Your work"} className={cn("mt-1 grid gap-px border-t border-border pt-1", expanded && area.label && "lg:border-t-0")}>
              {area.label && <p className={cn("hidden px-3 pb-0.5 text-2xs font-semibold uppercase tracking-wide text-fg-muted", wide)}>{area.label}</p>}
              {list.map((entry) => row(entry.id, sidebarLabel(entry), iconFor(entry.icon), inDestination(entry, app), () => go(entry.id, entryNav(entry))))}
            </div>
          );
        })}
      </nav>
      {admin && <div className="border-t border-border pt-2">{row("admin", sidebarLabel(admin), iconFor(admin.icon), app?.id === "admin", () => go("admin", entryNav(admin)))}</div>}
    </aside>
  );
}

/** Sections as a left rail, grouped under short headings. Applications that share a sidebar entry (for example Command and Patrols) share one rail, each under its own name. */
function SideRail({ app, item, data, go }: { app: App; item: NavItem; data: SuiteApps; go: NavTo }) {
  const members = destinationApps(app, data.apps);
  if (members.reduce((sum, member) => sum + member.nav.length, 0) < 2) return null;
  return (
    <nav aria-label={`${sidebarLabel(app)} sections`} className="hidden w-52 shrink-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-surface-raised/70 px-2 py-3 md:flex">
      {members.map((member, memberIndex) => (
        <div key={member.id} className="grid gap-3">
          {memberIndex > 0 && <p className="mt-1 border-t border-border px-3 pt-3 text-xs font-semibold text-fg">{member.name}</p>}
          {navGroups(member).map((group) => ({ ...group, items: group.items.filter((entry) => !overviewFolded(member.id, entry, data.apps)) })).filter((group) => group.items.length).map((group, index) => (
            <div key={group.label ?? `start-${index}`} role="group" aria-label={group.label ?? "Overview"} className="grid gap-px">
              {group.label && <p className="px-3 pb-0.5 text-2xs font-semibold uppercase tracking-wide text-fg-muted">{group.label}</p>}
              {group.items.map((entry) => { const on = member.id === app.id && entry.id === item.id; return (
                <button key={entry.id} type="button" onClick={() => go(member.id, entry.id)} aria-current={on ? "page" : undefined} className={cn("flex h-8 w-full items-center rounded-lg px-3 text-left text-sm transition-colors", on ? "bg-primary-subtle font-semibold text-primary-subtle-foreground" : "text-fg-secondary hover:bg-surface-hover hover:text-fg")}><span className="truncate">{entry.label}</span></button>); })}
            </div>))}
        </div>))}
    </nav>
  );
}

type Quick = { label: string; app: string; nav: string; intent: string; Icon: React.ElementType };
const quickActions: { label: string; app: string; target: string; intent: string; icon: string }[] = [
  { label: "New shift", app: "workforce", target: "roster", intent: "shifts", icon: "CalendarPlus" },
  { label: "Add employee", app: "hr", target: "employees", intent: "employees", icon: "UserPlus" },
  { label: "Request leave", app: "workplace", target: "leave-requests", intent: "leave-requests", icon: "Plane" },
  { label: "Report absence", app: "workplace", target: "absences", intent: "absences", icon: "Thermometer" },
  { label: "Record an SIA licence", app: "compliance", target: "licences", intent: "licences", icon: "BadgeCheck" },
  { label: "Add a client", app: "clients", target: "clients", intent: "clients", icon: "Building2" },
  { label: "Add a vacancy", app: "recruitment", target: "vacancies", intent: "vacancies", icon: "Megaphone" },
];
/** The common "new" jobs this person can reach. The page itself still checks whether they may create there. */
function quickFor(data: SuiteApps): Quick[] {
  return quickActions.flatMap((action) => {
    const entry = data.apps.find((candidate) => candidate.id === action.app)?.nav.find((nav) => !nav.hidden && ((nav.kind === "collection" && nav.collection === action.target && !nav.statuses) || (nav.kind === "view" && nav.view === action.target)));
    return entry ? [{ label: action.label, app: action.app, nav: entry.id, intent: action.intent, Icon: iconFor(action.icon) }] : [];
  });
}

function TopBar({ data, app, item, chrome, onSearch, onSections, onNew }: { data: SuiteApps; app: App | null; item: NavItem | null; chrome: Chrome; onSearch: () => void; onSections: () => void; onNew: (quick: Quick) => void }) {
  const pwa = useInstall();
  const headerRef = useAppHeader<HTMLElement>();
  const quick = quickFor(data);
  const sectionCount = app ? destinationApps(app, data.apps).reduce((sum, member) => sum + member.nav.length, 0) : 0;
  return (
    <header ref={headerRef} className="soft-panel relative flex min-h-14 flex-wrap items-center gap-2 rounded-none px-3 py-2 max-md:rounded-b-[28px] max-md:bg-deep-navy! max-md:pt-[calc(env(safe-area-inset-top)+0.5rem)] max-md:text-white max-md:shadow-overlay max-md:border-0 md:rounded-[var(--radius-lg)]">
      <div className="min-w-0 md:hidden"><div className="truncate text-sm font-semibold">{app ? sidebarLabel(app) : data.organization.name}</div></div>
      <div className="hidden min-w-0 flex-1 items-baseline gap-2 md:flex"><h1 className="truncate text-base font-semibold">{app ? sidebarLabel(app) : "Today"}</h1>{app && item && sectionCount > 1 && <span className="truncate text-sm text-fg-muted">/ {item.label}</span>}</div>
      <div className="ml-auto flex items-center gap-1.5">
        {quick.length > 0 && <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="hidden h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs hover:opacity-90 md:flex"><Plus className="size-4" />New</button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">{quick.map((entry) => <DropdownMenuItem key={entry.label} onSelect={() => onNew(entry)}><entry.Icon />{entry.label}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>}
        {chrome.siteSlot}
        <button type="button" onClick={onSearch} aria-label="Search" className="soft-pill grid size-10 place-items-center text-fg-secondary"><Search className="size-4" /></button>
        <button type="button" onClick={chrome.onNotifications} aria-label={`Notifications, ${chrome.unread} unread`} className="soft-pill relative grid size-10 place-items-center text-fg-secondary"><Bell className="size-4" />{chrome.unread > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-primary" />}</button>
        <DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label="Account menu" className="rounded-full ring-2 ring-white/70"><Avatar name={data.user.name} size={40} /></button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {(pwa.canInstall || pwa.ios) && <DropdownMenuItem onSelect={() => { if (pwa.canInstall) void pwa.install(); else toast({ title: "Install Vardren on this device", description: "Tap the Share button, then Add to Home Screen." }); }}>Install the app</DropdownMenuItem>}
            {(pwa.push === "on" || pwa.push === "off" || pwa.push === "blocked") && <DropdownMenuItem onSelect={() => { void pwa.togglePush().then((message) => toast({ title: "Alerts", description: message })); }}>{pwa.push === "on" ? "Turn alerts off" : "Turn alerts on"}</DropdownMenuItem>}
            <DropdownMenuItem onSelect={chrome.onProfile}>Profile and account security</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.dispatchEvent(new Event("vardren:lock"))}>Lock device</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.dispatchEvent(new Event("vardren:set-pin"))}>Set or change PIN</DropdownMenuItem>
            <DropdownMenuItem onSelect={chrome.onSignOut}>Sign out</DropdownMenuItem>
          </DropdownMenuContent></DropdownMenu>
      </div>
      {app && sectionCount > 1 && <button type="button" onClick={onSections} aria-label={`${app.name} sections`} className="order-last flex h-10 basis-full items-center justify-between rounded-full bg-white/10 px-4 text-sm font-medium md:hidden"><span className="truncate">{item?.label ?? "Sections"}</span><span className="flex items-center gap-1 text-xs text-white/70">{sectionCount} sections<ChevronDown className="size-4" /></span></button>}
    </header>
  );
}

/** Phone navigation: attached to the bottom edge, clear of the home indicator, with "New" raised in the middle. */
function MobileBar({ data, app, go, onMenu, onNew }: { data: SuiteApps; app: App | null; go: NavTo; onMenu: () => void; onNew: () => void }) {
  const workplace = data.apps.find((entry) => entry.id === "workplace");
  const messages = data.apps.find((entry) => entry.id === "communications");
  const tab = (label: string, Icon: React.ElementType, on: boolean, run: () => void) => <button key={label} type="button" onClick={run} aria-current={on ? "page" : undefined} className={cn("relative flex h-14 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 text-2xs font-medium transition-colors", on ? "text-primary" : "text-fg-muted")}><Icon className="size-[22px]" strokeWidth={on ? 2.2 : 1.6} />{label}{on && <span aria-hidden className="absolute bottom-1 h-1 w-5 rounded-full bg-primary" />}</button>;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex items-end rounded-t-[28px] bg-surface-raised px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-8px_28px_-12px_rgb(60_72_120_/_0.35)] md:hidden">
      {tab("Today", Home, !app, () => go(null))}
      {workplace ? tab("My work", Briefcase, app?.id === "workplace", () => go("workplace", entryNav(workplace))) : tab("Search", Search, false, () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true })))}
      <div className="grid flex-1 place-items-center"><button type="button" onClick={onNew} aria-label="New" className="-mt-7 mb-1 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-overlay ring-4 ring-surface-raised active:scale-95"><Plus className="size-6" /></button></div>
      {messages ? tab("Messages", MessagesSquare, app?.id === "communications", () => go("communications", entryNav(messages))) : tab("Search", Search, false, () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true })))}
      {tab("Menu", Menu, !!app && app.id !== "workplace" && app.id !== "communications", onMenu)}
    </nav>
  );
}

/** Phone menu: every area the person can open, grouped the same way as the desktop sidebar. */
function MenuSheet({ open, onOpenChange, data, go }: { open: boolean; onOpenChange: (open: boolean) => void; data: SuiteApps; go: NavTo }) {
  const tile = (entry: App) => { const Icon = iconFor(entry.icon); return <button key={entry.id} type="button" onClick={() => go(entry.id, entryNav(entry))} className="soft-card grid justify-items-center gap-1 p-3 text-center"><span className="grid size-10 place-items-center rounded-2xl bg-primary-subtle text-primary"><Icon className="size-5" /></span><span className="text-xs font-medium leading-tight">{sidebarLabel(entry)}</span></button>; };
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
function SectionsSheet({ open, onOpenChange, app, item, data, go }: { open: boolean; onOpenChange: (open: boolean) => void; app: App | null; item: NavItem | null; data: SuiteApps; go: NavTo }) {
  if (!app) return null;
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="bottom" title={sidebarLabel(app)} description="Choose a section">
        <div className="grid gap-3 overflow-y-auto p-3">{destinationApps(app, data.apps).flatMap((member, memberIndex) => navGroups(member).map((group, index) => ({ member, memberIndex, group, index }))).map(({ member, memberIndex, group, index }) => (
          <div key={`${member.id}/${group.label ?? index}`} className="grid gap-1">
            {(group.label || (memberIndex > 0 && index === 0)) && <p className="px-4 text-xs font-semibold uppercase tracking-wide text-fg-muted">{memberIndex > 0 ? `${member.name}${group.label ? ` · ${group.label}` : ""}` : group.label}</p>}
            <ul className="grid gap-1">{group.items.map((entry) => { const on = member.id === app.id && entry.id === item?.id; return <li key={entry.id}><button type="button" onClick={() => go(member.id, entry.id)} aria-current={on ? "page" : undefined} className={cn("flex h-12 w-full items-center justify-between rounded-2xl px-4 text-left text-sm", on ? "bg-primary-subtle font-semibold text-fg" : "hover:bg-surface-hover")}>{entry.label}{on && <Check className="size-4 text-primary" />}</button></li>; })}</ul>
          </div>))}</div>
      </DrawerContent>
    </Drawer>
  );
}

/** Phone list of the "New" jobs. */
function NewSheet({ open, onOpenChange, data, onNew }: { open: boolean; onOpenChange: (open: boolean) => void; data: SuiteApps; onNew: (quick: Quick) => void }) {
  const quick = quickFor(data);
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="bottom" title="New" description="Start something new">
        {quick.length ? <ul className="grid gap-1 overflow-y-auto p-3">{quick.map((entry) => <li key={entry.label}><button type="button" onClick={() => onNew(entry)} className="flex h-12 w-full items-center gap-3 rounded-2xl px-4 text-left text-sm hover:bg-surface-hover"><span className="grid size-8 place-items-center rounded-xl bg-primary-subtle text-primary"><entry.Icon className="size-4" /></span>{entry.label}</button></li>)}</ul>
          : <p className="p-5 text-sm text-fg-secondary">There is nothing you can create from here. Open a section from the menu to see what you can do there.</p>}
      </DrawerContent>
    </Drawer>
  );
}

type Hit = { kind: string; id: string; title: string; subtitle: string; app: string; collection?: string };
/** Search across applications, their sections and the records and people this person is allowed to see. */
function SuiteSearch({ open, initial, onOpenChange, data, go }: { open: boolean; initial: string; onOpenChange: (open: boolean) => void; data: SuiteApps; go: NavTo }) {
  const [q, setQ] = React.useState(initial);
  const [hits, setHits] = React.useState<Hit[]>([]);
  const [busy, setBusy] = React.useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- search box starts from the given text each time it opens
  React.useEffect(() => { if (open) setQ(initial); }, [open, initial]);
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clears results when the search is closed or too short
    if (!open || q.trim().length < 2) { setHits([]); return; }
    let live = true; setBusy(true);
    const timer = setTimeout(() => { suite<Hit[]>("suite.search", { q: q.trim() }).then((list) => { if (live) setHits(list); }).catch(() => { if (live) setHits([]); }).finally(() => { if (live) setBusy(false); }); }, 220);
    return () => { live = false; clearTimeout(timer); };
  }, [q, open]);
  const needle = q.trim().toLowerCase();
  const places = needle.length < 1 ? [] : data.apps.flatMap((entry) => entry.nav.filter((nav) => !nav.hidden && `${entry.name} ${nav.label}`.toLowerCase().includes(needle)).map((nav) => ({ app: entry.id, nav: nav.id, label: `${entry.name} · ${nav.label}` }))).slice(0, 8);
  const open_ = (hit: Hit) => hit.kind === "Application" ? go(hit.id, (() => { const found = data.apps.find((entry) => entry.id === hit.id); return found ? entryNav(found) : undefined; })()) : hit.kind === "Employee" ? go("hr", "employees") : go(hit.app, navIdFor(data.apps, hit.app, hit.collection ?? ""));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl" aria-describedby={undefined}>
        <div className="flex items-center gap-2 pr-8"><Search className="size-4 text-fg-muted" /><input autoFocus value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search people, records, applications" aria-label="Search" className="h-10 flex-1 bg-transparent text-md outline-none" /></div>
        <div className="grid max-h-[50dvh] gap-1 overflow-y-auto" role="listbox" aria-label="Results">
          {places.map((place) => <button key={place.app + place.nav} type="button" onClick={() => go(place.app, place.nav)} className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-surface-hover"><span>{place.label}</span><span className="text-xs text-fg-muted">Go to</span></button>)}
          {hits.map((hit) => <button key={hit.kind + hit.id} type="button" onClick={() => open_(hit)} className="grid gap-0.5 rounded-xl px-3 py-2 text-left hover:bg-surface-hover"><span className="text-sm font-medium">{hit.title}</span><span className="text-xs text-fg-muted">{hit.kind} · {hit.subtitle}</span></button>)}
          {needle.length >= 2 && !busy && !places.length && !hits.length && <p className="px-3 py-4 text-sm text-fg-muted">Nothing found. You only see what your permissions allow.</p>}
          {needle.length < 2 && <p className="px-3 py-4 text-sm text-fg-muted">Type at least two characters. Press Ctrl or Cmd + K any time.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const collectionToNav = (app: App, collection: string, statuses?: string[]) => app.nav.find((entry) => entry.kind === "collection" && entry.collection === collection && (!statuses || !entry.statuses || statuses.every((s) => entry.statuses!.includes(s)))) ?? app.nav.find((entry) => entry.kind === "collection" && entry.collection === collection);

function AppView({ app, item, data, renderLegacy, openMobile, go }: { app: App; item: NavItem; data: SuiteApps; renderLegacy: LegacyRenderer; openMobile: (screen: string) => void; go: NavTo }) {
  const goFor = (home: App): Go => (target) => {
    if (target.view) { const entry = home.nav.find((nav) => nav.kind === "view" && nav.view === target.view); if (entry) { go(home.id, entry.id); return; } }
    if (target.collection) { const entry = collectionToNav(home, target.collection, target.statuses); if (entry) { go(home.id, entry.id); return; } }
    toast({ title: "That is in another application", description: "Open it from the home screen." });
  };
  const inApp = goFor(app);
  switch (item.kind) {
    case "legacy": return <>{renderLegacy(item.section, item.tab)}</>;
    case "mobile": return <Page title={item.label} sub="This opens in the mobile workspace."><Button onClick={() => openMobile(item.screen)}>Open {item.label}</Button></Page>;
    case "collection": return <CollectionView collection={item.collection} statuses={item.statuses} title={item.label} />;
    case "view": return <ViewSwitch app={app} view={item.view} title={item.label} renderLegacy={renderLegacy} inApp={inApp} overview={overviewApps(app.id, data.apps).flatMap((id) => data.apps.filter((entry) => entry.id === id)).map((entry) => ({ id: entry.id, go: goFor(entry) }))} />;
  }
}

function ViewSwitch({ app, view, title, renderLegacy, inApp, overview }: { app: App; view: string; title: string; renderLegacy: LegacyRenderer; inApp: Go; overview: { id: string; go: Go }[] }) {
  switch (view) {
    case "dashboard": return app.id === "operations" ? <>{renderLegacy("Overview")}</> : <Tiles sources={overview.length ? overview : [{ id: app.id, go: inApp }]} title={overview.length > 1 ? destinationLabel(app.id, app.name) : app.name} sub={overview.length > 1 ? undefined : app.description} />;
    case "employees": return <Employees />;
    case "roster": return <Schedule go={inApp} />;
    case "open-shifts": return <OpenShifts />;
    case "today": return <TodayBoard />;
    case "cover": return <SitesAndCover go={inApp} />;
    case "my-calendar": return <MyCalendar />;
    case "compliance-matrix": return <ComplianceMatrix />;
    case "compliance-audit": return <ComplianceMatrix gapsOnly title="Audit preparation: gaps and expiries" />;
    case "pipeline": return <Pipeline />;
    case "sites": return <Sites go={inApp} />;
    case "labour-costs": return <LabourCosts />;
    case "timesheets": return <Timesheets />;
    case "payroll-review": return <PayrollReview />;
    case "my-profile": return <MyProfile />;
    case "my-reviews": return <MyReviews />;
    case "review-calibration": return <Calibration />;
    case "policy-acknowledgements": return <PolicyCoverage />;
    case "my-policies": return <MyPolicies />;
    case "probation": return <ProbationView go={inApp} />;
    case "reporting": return <Tiles sources={[{ id: "hr", go: inApp }]} title="HR reporting" sub="Headcount, onboarding, leave and absence at a glance." />;
    case "reporting": return <PeopleReport />;
    case "retention": return <CandidateData />;
    case "analytics-workforce": return <Tiles sources={[{ id: "workforce", go: inApp }]} title="Workforce analytics" />;
    case "analytics-hr": return <Tiles sources={[{ id: "hr", go: inApp }]} title="HR analytics" />;
    case "analytics-compliance": return <Tiles sources={[{ id: "compliance", go: inApp }]} title="Compliance analytics" />;
    case "attendance-exceptions": return <CollectionView collection="attendance" statuses={["disputed", "clocked-in"]} title="Attendance exceptions" />;
    case "applications": return <Applications />;
    default: return <Page title={title}><EmptyState title="Not available" body="This section is not available." /></Page>;
  }
}
