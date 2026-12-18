"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/patterns/states";
import { toast } from "@/components/ui/toast";
import type { Distribution } from "@/domain/performance";
import { suite, useLoad } from "./client";
import { Page, Panel } from "./collection-view";

type Mine = { id: string; reference: string; status: string; reviewType: string; reviewDate: string | null; selfAssessment: string; canSelfAssess: boolean; released: boolean; rating: string | null; managerAssessment: string | null; objectives: string | null; feedback: string | null; actions: string | null; acknowledgedAt: string | null };
const statusLabel: Record<string, string> = { scheduled: "Scheduled", "in-progress": "In progress", completed: "Completed", "signed-off": "Signed off" };
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Section({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return <div><h3 className="text-sm font-medium">{title}</h3><p className="whitespace-pre-wrap text-sm text-fg-secondary">{text}</p></div>;
}

function ReviewCard({ review, onChanged }: { review: Mine; onChanged: () => void }) {
  const [text, setText] = React.useState(review.selfAssessment);
  const [busy, setBusy] = React.useState(false);
  const run = async (action: string, input: unknown, done: string) => {
    setBusy(true);
    try { await suite(action, input); toast({ title: done, tone: "success" }); onChanged(); }
    catch (e) { toast({ title: "That could not be saved", description: e instanceof Error ? e.message : undefined, tone: "critical" }); } finally { setBusy(false); }
  };
  return (
    <Panel title={`${review.reviewType}${review.reviewDate ? `, ${day(review.reviewDate)}` : ""}`} action={<Badge tone={review.released ? "success" : "info"}>{statusLabel[review.status] ?? review.status}</Badge>}>
      {review.canSelfAssess ? (
        <div className="grid gap-2">
          <Field label="Your self-assessment" hint="What went well, what you found difficult, and what support or development you would like. Your manager will read this before your review.">
            <textarea value={text} onChange={(event) => setText(event.target.value)} rows={6} maxLength={5000} className="min-h-32 w-full rounded-md border border-border bg-surface p-2 text-sm" />
          </Field>
          <div><Button size="sm" loading={busy} disabled={!text.trim()} onClick={() => run("hr.selfAssessment", { reviewId: review.id, text }, "Self-assessment saved")}>Save self-assessment</Button></div>
        </div>
      ) : <Section title="Your self-assessment" text={review.selfAssessment || "You did not add a self-assessment."} />}
      {review.released ? (
        <div className="grid gap-3 border-t border-border pt-3">
          {review.rating && <div className="flex items-center gap-2 text-sm"><span className="text-fg-muted">Overall rating</span><Badge tone="neutral">{String(review.rating)}</Badge></div>}
          <Section title="Manager's assessment" text={review.managerAssessment} /><Section title="Objectives" text={review.objectives} /><Section title="Feedback" text={review.feedback} /><Section title="Agreed actions" text={review.actions} />
          {review.acknowledgedAt ? <p className="text-xs text-fg-muted">You confirmed you received this review on {day(review.acknowledgedAt)}.</p>
            : <div className="grid gap-1"><div><Button size="sm" variant="secondary" loading={busy} onClick={() => run("hr.acknowledgeReview", { reviewId: review.id }, "Receipt recorded")}>Confirm I have received this review</Button></div><p className="text-xs text-fg-muted">This confirms you have seen it. It does not mean you agree. If you disagree, raise it with HR.</p></div>}
        </div>
      ) : <p className="text-xs text-fg-muted">Your manager&apos;s assessment is shared with you once the review is completed.</p>}
    </Panel>
  );
}

/** The signed-in employee's own reviews, with a place for their self-assessment. */
export function MyReviews() {
  const { data, error, loading, reload } = useLoad<Mine[]>(() => suite("hr.myReviews", {}), "my-reviews");
  return (
    <Page title="My reviews" sub="Your performance reviews and one-to-ones. You write your self-assessment here before the review.">
      {error ? <EmptyState title="Your reviews could not be loaded" body={error} /> : loading && !data ? <p className="text-sm text-fg-muted">Loading…</p> : !data?.length ? <EmptyState title="No reviews yet" body="When a review is scheduled for you it will appear here." /> : <div className="grid gap-3">{data.map((review) => <ReviewCard key={review.id} review={review} onChanged={reload} />)}</div>}
    </Page>
  );
}

type Calib = { reviewType: string; overall: Distribution; departments: { department: string; distribution: Distribution }[]; note: string };
const types = ["Annual appraisal", "Probation review", "Competency assessment", "Management review"];
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

function Bars({ d }: { d: Distribution }) {
  const max = Math.max(1, ...d.counts.map((c) => c.count));
  return (
    <ul className="grid gap-1.5">{d.counts.map((c) => (
      <li key={c.rating} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-2 text-sm"><span>{c.rating}</span><div className="h-1.5 overflow-hidden rounded-full bg-neutral-subtle" aria-hidden="true"><div className="h-full rounded-full bg-fg-secondary/60" style={{ width: `${(c.count / max) * 100}%` }} /></div><span className="text-right tabular-nums">{c.count}</span></li>))}
    </ul>
  );
}

/** For HR: the spread of completed ratings by department, to check for consistency between managers. */
export function Calibration() {
  const [type, setType] = React.useState(types[0]);
  const [from, setFrom] = React.useState(() => isoDay(new Date(Date.now() - 365 * 86_400_000)));
  const [to, setTo] = React.useState(() => isoDay(new Date()));
  const { data, error, loading } = useLoad<Calib>(() => suite("hr.calibration", { from, to, reviewType: type }), `${type}|${from}|${to}`);
  return (
    <Page title="Review calibration" sub="How completed ratings are spread, to check managers are applying the scale consistently. It is not a target and nothing is changed from here.">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Review type"><select value={type} onChange={(event) => setType(event.target.value)} className="h-9 rounded-md border border-border bg-surface px-2 text-sm">{types.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="From"><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
      </div>
      {error ? <EmptyState title="Calibration could not be loaded" body={error} /> : loading && !data ? <p className="text-sm text-fg-muted">Loading…</p> : data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="All departments" action={<span className="text-xs text-fg-muted">{data.overall.rated} rated · {data.overall.notYetComplete} not yet complete</span>}>
            {data.overall.total === 0 ? <p className="text-sm text-fg-muted">No reviews dated in this period.</p> : data.overall.smallGroup ? <p className="text-sm text-fg-muted">Fewer than five completed reviews, so no breakdown is shown.</p> : <Bars d={data.overall} />}
          </Panel>
          {data.departments.map((entry) => (
            <Panel key={entry.department} title={entry.department} action={<span className="text-xs text-fg-muted">{entry.distribution.rated} rated</span>}>
              {entry.distribution.smallGroup ? <p className="text-sm text-fg-muted">Fewer than five completed reviews, so no breakdown is shown.</p> : <Bars d={entry.distribution} />}
            </Panel>))}
        </div>)}
      {data && <p className="text-xs text-fg-muted">{data.note}</p>}
    </Page>
  );
}
