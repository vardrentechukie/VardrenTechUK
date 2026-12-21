"use client";

import * as React from "react";
import { LegacyHost } from "@/components/company/legacy-host";
import { Button } from "@/components/ui/button";
import { D, useVardren } from "@/prototype/store";
import { appById } from "@/config/catalogue";
import { templateById } from "@/config/forms/templates";
import { screens } from "@/prototype/mobile/screens";
import { LiveSafety } from "@/prototype/mobile/field";

/** Reuse the existing report editor and field workflows, without its old
 * launcher, More tab, search, intelligence or management screens.
 */
const permitted = new Set([
  "incidents", "incident", "incident-new", "occurrence", "notebook", "notebook-new", "notebook-entry",
  "forms", "app", "evidence-new", "evidence-item", "patrols", "safety", "comms", "chat",
]);

export function OfficerRecordScreen({ root }: { root: string }) {
  return <LegacyHost title="Officer records"><RecordBody key={root} root={root} /></LegacyHost>;
}

function RecordBody({ root }: { root: string }) {
  const s = useVardren();
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    if (root !== "safety") s.nav.reset(root);
    // The root changes with authorised route navigation. Avoid rendering the
    // previous internal stack for a frame while the new root is applied.
    queueMicrotask(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset once when the route changes
  }, [root]);
  const name = s.screen.name;
  const Screen = screens[name];
  const appId = s.screen.params?.appId ?? "";
  const formAllowed = name !== "app" || (!!templateById(appId) && (!appById(appId) || s.apps.some((app) => app.id === appId)));
  return <div className="min-w-0">
    {D.sites.length > 1 && <div className="flex justify-end px-4 py-2"><select aria-label="Site" value={s.siteId} onChange={(event) => s.setSiteId(event.target.value)} className="h-10 max-w-full rounded-full bg-surface-raised px-3 text-sm ring-1 ring-border">{D.sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}</select></div>}
    {root === "safety" ? <LiveSafety /> : !ready ? null : permitted.has(name) && formAllowed && Screen ? <Screen key={`${name}-${JSON.stringify(s.screen.params ?? {})}`} /> : <div className="p-4"><Button onClick={() => s.nav.reset(root)}>Return to reporting</Button></div>}
  </div>;
}
