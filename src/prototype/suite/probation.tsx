"use client";
import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/patterns/states";
import type { ProbationState } from "@/domain/probation";
import { suite, useLoad } from "./client";
import { Page } from "./collection-view";
import type { Go } from "./views";

type Row = { employeeId: string; name: string; number: string; probationEnd: string; daysLeft: number; state: ProbationState; reviewStatus: string | null };
const tone = { overdue: "critical", "due-soon": "warning", upcoming: "neutral", reviewed: "success" } as const;
const label = { overdue: "Review overdue", "due-soon": "Review due soon", upcoming: "In probation", reviewed: "Review completed" } as const;
const date = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const when = (n: number) => (n === 0 ? "Today" : n > 0 ? `In ${n} ${n === 1 ? "day" : "days"}` : `${-n} ${n === -1 ? "day" : "days"} ago`);

/** Probation periods from each employee's current contract, with whether the probation review has been completed. */
export function ProbationView({ go }: { go: Go }) {
  const { data, error, loading } = useLoad<{ rows: Row[] }>(() => suite("hr.probation", {}), "probation");
  const columns: Column<Row>[] = [
    { key: "name", header: "Employee", cell: (row) => <span><span className="font-medium">{row.name}</span> <span className="text-xs text-fg-muted">{row.number}</span></span>, sortValue: (row) => row.name },
    { key: "end", header: "Probation ends", cell: (row) => <span>{date(row.probationEnd)} <span className="text-xs text-fg-muted">{when(row.daysLeft)}</span></span>, sortValue: (row) => row.probationEnd },
    { key: "state", header: "Status", cell: (row) => <Badge tone={tone[row.state]}>{label[row.state]}</Badge>, sortValue: (row) => row.state },
  ];
  return (
    <Page title="Probation" sub="Probation periods from each current contract. A probation review should be completed before the period ends; the outcome is always a manager's and HR's decision.">
      {error ? <EmptyState title="Probation could not be loaded" body={error} /> : loading && !data ? <p className="text-sm text-fg-muted">Loading…</p> : !data?.rows.length
        ? <EmptyState title="No probation periods to show" body="People appear here when their contract has a probation end date within the next 90 days, or has passed without a completed review." />
        : <DataTable columns={columns} rows={data.rows.map((row) => ({ ...row, id: row.employeeId }))} pageSize={15} onRowClick={() => go({ collection: "performance-reviews" })} />}
    </Page>
  );
}
