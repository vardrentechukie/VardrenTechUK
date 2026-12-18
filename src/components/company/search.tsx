"use client";
import * as React from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { entryNav } from "@/config/suite/apps";
import { suite } from "@/prototype/suite/client";
import { navIdFor } from "@/prototype/suite/home";
import { useCompany } from "./context";

type Hit = { kind: string; id: string; title: string; subtitle: string; app: string; collection?: string };
/** Search across applications, their sections and the records and people this person is allowed to see. */
export function CompanySearch({ open, initial = "", onOpenChange }: { open: boolean; initial?: string; onOpenChange: (open: boolean) => void }) {
  const { data, go } = useCompany();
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
        <div className="flex items-center gap-2 pr-8"><Search className="size-4 text-fg-muted" aria-hidden /><input autoFocus value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search people, records, applications" aria-label="Search" className="h-10 flex-1 bg-transparent text-md outline-none" /></div>
        <div className="grid max-h-[50dvh] gap-1 overflow-y-auto" role="listbox" aria-label="Results">
          {places.map((place) => <button key={place.app + place.nav} type="button" onClick={() => { onOpenChange(false); go(place.app, place.nav); }} className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-surface-hover"><span>{place.label}</span><span className="text-xs text-fg-muted">Go to</span></button>)}
          {hits.map((hit) => <button key={hit.kind + hit.id} type="button" onClick={() => { onOpenChange(false); open_(hit); }} className="grid gap-0.5 rounded-xl px-3 py-2 text-left hover:bg-surface-hover"><span className="text-sm font-medium">{hit.title}</span><span className="text-xs text-fg-muted">{hit.kind} · {hit.subtitle}</span></button>)}
          {needle.length >= 2 && !busy && !places.length && !hits.length && <p className="px-3 py-4 text-sm text-fg-muted">Nothing found. You only see what your permissions allow.</p>}
          {needle.length < 2 && <p className="px-3 py-4 text-sm text-fg-muted">Type at least two characters. Press Ctrl or Cmd + K any time.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

