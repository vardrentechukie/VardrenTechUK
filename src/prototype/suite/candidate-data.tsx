"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/patterns/states";
import { toast } from "@/components/ui/toast";
import { suite, useLoad } from "./client";
import { Page, Panel } from "./collection-view";

type Candidate = { id: string; reference: string; name: string; status: string; dueOn: string | null; action: "keep" | "erase" | "leave-pool"; reason: string; legalHold: boolean; consentValid: boolean };
type Result = { candidates: Candidate[]; rules: { unsuccessfulMonths: number; poolMonths: number } };
const longDate = (day: string | null) => (day ? new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "Not set");

/** Unsuccessful candidates and the talent pool: when each record will be erased, plus export and erasure on request. */
export function CandidateData() {
  const { data, error, loading, reload } = useLoad<Result>(() => suite("recruitment.retention", {}), "candidate-retention");
  const [erasing, setErasing] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const exportOne = async (item: Candidate) => {
    try {
      const out = await suite<{ filename: string; json: string }>("recruitment.exportCandidate", { applicantId: item.id });
      const url = URL.createObjectURL(new Blob([out.json], { type: "application/json" }));
      const link = document.createElement("a"); link.href = url; link.download = out.filename; link.click(); URL.revokeObjectURL(url);
    } catch (e) { toast({ title: "The export failed", description: e instanceof Error ? e.message : undefined, tone: "critical" }); }
  };
  const erase = async (item: Candidate) => {
    setBusy(true);
    try { await suite("recruitment.eraseCandidate", { applicantId: item.id, reason: reason.trim() }); toast({ title: `${item.reference} erased` }); setErasing(null); setReason(""); reload(); }
    catch (e) { toast({ title: "Not erased", description: e instanceof Error ? e.message : undefined, tone: "critical" }); } finally { setBusy(false); }
  };
  const rules = data?.rules;
  return (
    <Page title="Candidate data" sub={rules ? `Unsuccessful candidates are erased ${rules.unsuccessfulMonths} months after the outcome. The talent pool needs the candidate's recorded consent, lasts up to ${rules.poolMonths} months and can be renewed or withdrawn at any time. A legal hold stops erasure.` : undefined}>
      {error ? <EmptyState title="Candidate data could not be loaded" body={error} /> : loading && !data ? <p className="text-sm text-fg-muted">Loading…</p> : data && (
        <Panel title="Unsuccessful candidates and talent pool">
          {!data.candidates.length ? <p className="text-sm text-fg-muted">No unsuccessful candidates or talent pool members are held.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">Candidates with the date their record will be erased</caption>
              <thead><tr className="text-left text-xs text-fg-muted"><th scope="col" className="py-1 pr-3 font-medium">Candidate</th><th scope="col" className="py-1 pr-3 font-medium">Status</th><th scope="col" className="py-1 pr-3 font-medium">Erased or reviewed on</th><th scope="col" className="py-1 pr-3 font-medium">Why</th><th scope="col" className="py-1 text-right font-medium">Requests</th></tr></thead>
              <tbody>{data.candidates.map((item) => (
                <tr key={item.id} className="border-t border-border align-top">
                  <th scope="row" className="py-2 pr-3 text-left font-normal"><span className="font-medium">{item.name || item.reference}</span><span className="block text-xs text-fg-muted">{item.reference}{item.legalHold ? " · legal hold" : ""}</span></th>
                  <td className="py-2 pr-3">{item.status === "talent-pool" ? (item.consentValid ? "Talent pool, consent current" : "Talent pool, consent missing or expired") : "Not progressed"}</td>
                  <td className="py-2 pr-3 tabular-nums">{longDate(item.dueOn)}</td>
                  <td className="py-2 pr-3 text-fg-secondary">{item.reason}</td>
                  <td className="py-2 text-right">
                    {erasing === item.id ? (
                      <div className="grid justify-items-end gap-2"><label className="sr-only" htmlFor={`why-${item.id}`}>Reason for erasure</label>
                        <input id={`why-${item.id}`} className="w-56 rounded-md border border-border bg-surface px-2 py-1 text-sm" placeholder="Reason, for the audit log" value={reason} onChange={(e) => setReason(e.target.value)} />
                        <div className="flex gap-2"><Button variant="secondary" onClick={() => { setErasing(null); setReason(""); }}>Cancel</Button><Button onClick={() => erase(item)} disabled={busy || reason.trim().length < 5}>Erase permanently</Button></div></div>
                    ) : (
                      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => exportOne(item)}>Export</Button><Button variant="secondary" onClick={() => setErasing(item.id)} disabled={item.legalHold}>Erase…</Button></div>)}
                  </td>
                </tr>))}</tbody></table></div>)}
          <p className="text-xs text-fg-muted">Erasing removes the applicant record, its history, interviews and any offer that was not accepted. Only HR can erase. The audit log keeps the record reference and your reason, not the candidate&apos;s details.</p>
        </Panel>)}
    </Page>
  );
}
