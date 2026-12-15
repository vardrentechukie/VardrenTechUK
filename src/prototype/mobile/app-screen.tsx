"use client";
import * as React from "react";
import { Plus, FileText, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Ref, Timestamp } from "@/components/ui/ref";
import { EmptyState, SubmissionConfirmation } from "@/components/patterns/states";
import { appById } from "@/config/catalogue";
import { templateById } from "@/config/forms/templates";
import { FormRenderer } from "../forms/renderer";
import { StatementFlow } from "../statements/statement";
import { useVardren } from "../store";
import { Body, ScreenHeader, Group, ListRow } from "./kit";

/** Universal app screen: every form-driven app in the catalogue renders through here. */
export function AppScreen() {
  const s = useVardren();
  const p = s.screen.params ?? {};
  const appId = p.appId ?? "";
  const app = s.apps.find((item) => item.id === appId) ?? appById(appId);
  const template = templateById(appId);
  const requestedDraft=s.submissions.find((item)=>item.ref===p.ref&&item.templateId===appId&&item.state==="draft");
  const [mode, setMode] = React.useState<"list" | "new" | "done">(p.mode === "new"||requestedDraft ? "new" : "list");
  const [selectedRef, setSelectedRef] = React.useState<string | null>(requestedDraft?null:p.ref??null);
  const [draftRef, setDraftRef] = React.useState<string | undefined>(requestedDraft?.ref);
  const [result, setResult] = React.useState<{ ref: string; state: "submitted" | "queued" } | null>(null);
  const title = app?.name ?? template?.name ?? "Form";

  if (!template) return (<><ScreenHeader title={title} /><Body><EmptyState title="Form not configured" body="An administrator can attach a template to this app in Admin › Forms." /></Body></>);

  if (mode === "done" && result) return (
    <>
      <ScreenHeader title={title} />
      <Body><SubmissionConfirmation state={result.state === "submitted" ? "delivered" : "queued"} reference={result.ref} onDone={() => { setMode("list"); setResult(null); }} /></Body>
    </>
  );

  const statementKind = appId === "witness-statement" ? "witness" : appId === "officer-statement" ? "officer" : null;
  if (mode === "new" && statementKind) return (
    <StatementFlow kind={statementKind} draftRef={draftRef} incidentRef={s.submissions.find((item) => item.ref === draftRef)?.incidentRef ?? (p.incident || undefined)} partyId={p.party} taskId={p.task} continuationOf={p.cont || (s.submissions.find((item) => item.ref === draftRef)?.values.continuationOf as string | undefined)} onExit={() => (p.mode === "new" ? s.nav.pop() : setMode("list"))} />
  );

  if (mode === "new") return (
    <>
      <ScreenHeader title={template.name} subtitle={<>v{template.version}{template.confidential && " · confidential"}{p.incident && <> · linked to <Ref>{p.incident}</Ref></>}</>} />
      <Body><FormRenderer template={template} draftReference={draftRef} incidentRef={s.submissions.find((item) => item.ref === draftRef)?.incidentRef ?? p.incident} onDone={(ref, state) => { setResult({ ref, state }); setMode("done"); }} /></Body>
    </>
  );

  const subs = s.submissions.filter((x) => x.templateId === template.id);
  const selected = subs.find((item) => item.ref === selectedRef);
  if (selected) {
    const values = selected.values;
    return <><ScreenHeader title={selected.title} subtitle={selected.ref} /><Body><Button variant="secondary" onClick={() => setSelectedRef(null)}>Back to records</Button><p className="text-sm text-fg-muted">{selected.state} · <Timestamp iso={selected.at} withDate /></p>{typeof values.text === "string" ? <div className="whitespace-pre-wrap soft-card p-4 text-sm">{values.text}</div> : <dl className="grid gap-3 soft-card p-4">{Object.entries(values).map(([key,value]) => <div key={key}><dt className="text-xs font-semibold text-fg-muted">{key}</dt><dd className="whitespace-pre-wrap break-words text-sm">{typeof value === "object" ? JSON.stringify(value, null, 2) : String(value ?? "—")}</dd></div>)}</dl>}</Body></>;
  }
  return (
    <>
      <ScreenHeader title={title} subtitle={template.description ?? template.category} actions={<Button size="sm" onClick={() => {setDraftRef(undefined);setMode("new");}}><Plus /> New</Button>} />
      <Body>
        {template.confidential && <p className="flex items-start gap-2 rounded-md bg-neutral-subtle p-3 text-xs text-fg-secondary"><Lock className="mt-0.5 size-3.5 shrink-0" /> Records in this app are confidential. Only authorised roles can open them, and every view is audited.</p>}
        {subs.length === 0 ? (
          <EmptyState icon={app?.Icon ?? FileText} title={`No ${template.name.toLowerCase()} records yet`} body={`Records you create are linked to ${s.site.name} and your ${s.terms.shift.toLowerCase()}.`} action={<Button onClick={() => setMode("new")}><Plus /> Start {template.name.toLowerCase()}</Button>} />
        ) : (
          <Group>
            {subs.map((x) => (
              <ListRow key={x.id} icon={app?.Icon ?? FileText} title={x.title} meta={<><Ref>{x.ref}</Ref> · <Timestamp iso={x.at} withDate /></>}
                onClick={() => {if(x.state === "draft"){setDraftRef(x.ref);setMode("new");}else setSelectedRef(x.ref);}} right={<Badge tone={x.state === "queued" ? "warning" : x.state === "draft" ? "neutral" : "success"}>{x.state === "queued" ? "On device" : x.state === "draft" ? "Draft" : x.state === "awaiting-approval" ? "Awaiting approval" : x.state === "returned" ? "Returned" : "Submitted"}</Badge>} />
            ))}
          </Group>
        )}
        <p className="text-center text-xs text-fg-muted">Template {template.id} · version {template.version}{template.approval && template.approval !== "none" ? ` · requires ${template.approval} approval` : ""}</p>
      </Body>
    </>
  );
}
