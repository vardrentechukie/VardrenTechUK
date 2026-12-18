"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Calendar dates are plain "YYYY-MM-DD" strings so no time zone can shift them. Weeks start on Monday (UK and Ireland). */
export type IsoDate = string;
const pad = (n: number) => String(n).padStart(2, "0");
export const toIso = (year: number, month: number, day: number): IsoDate => `${year}-${pad(month)}-${pad(day)}`;
export const parseIso = (value: IsoDate) => { const [y, m, d] = value.split("-").map(Number); return { y, m, d }; };
export const isIsoDate = (value: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const { y, m, d } = parseIso(value); const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
export const addDays = (value: IsoDate, days: number): IsoDate => { const { y, m, d } = parseIso(value); const t = new Date(Date.UTC(y, m - 1, d + days)); return toIso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
export const addMonths = (value: IsoDate, months: number): IsoDate => { const { y, m, d } = parseIso(value); const t = new Date(Date.UTC(y, m - 1 + months, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return toIso(t.getUTCFullYear(), t.getUTCMonth() + 1, Math.min(d, last)); };
const weekday = (value: IsoDate) => { const { y, m, d } = parseIso(value); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; }; // 0 = Monday
export const formatUk = (value: IsoDate) => { const { y, m, d } = parseIso(value); return `${pad(d)}/${pad(m)}/${y}`; };
export const parseUk = (text: string): IsoDate | null => { const match = text.trim().match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/); if (!match) return null; const iso = toIso(Number(match[3]), Number(match[2]), Number(match[1])); return isIsoDate(iso) ? iso : null; };
const monthName = (m: number, y: number) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
const longName = (value: IsoDate) => { const { y, m, d } = parseIso(value); return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d))); };

export function Calendar({ value, onChange, min, max, today, className }: { value?: IsoDate | null; onChange: (value: IsoDate) => void; min?: IsoDate; max?: IsoDate; today: IsoDate; className?: string }) {
  const [focused, setFocused] = React.useState<IsoDate>(value && isIsoDate(value) ? value : today);
  const grid = React.useRef<HTMLDivElement>(null);
  const { y, m } = parseIso(focused);
  const first = toIso(y, m, 1);
  const lead = weekday(first);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (IsoDate | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => toIso(y, m, i + 1))];
  const disabled = (date: IsoDate) => (min ? date < min : false) || (max ? date > max : false);
  const move = (next: IsoDate) => { if (disabled(next)) return; setFocused(next); requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus()); };
  const onKey = (event: React.KeyboardEvent) => {
    const map: Record<string, IsoDate> = { ArrowLeft: addDays(focused, -1), ArrowRight: addDays(focused, 1), ArrowUp: addDays(focused, -7), ArrowDown: addDays(focused, 7), PageUp: addMonths(focused, event.shiftKey ? -12 : -1), PageDown: addMonths(focused, event.shiftKey ? 12 : 1), Home: addDays(focused, -weekday(focused)), End: addDays(focused, 6 - weekday(focused)) };
    if (map[event.key]) { event.preventDefault(); move(map[event.key]); }
  };
  return (
    <div className={cn("w-64 select-none", className)}>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => setFocused(addMonths(focused, -1))} className="grid size-8 place-items-center rounded-md hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"><ChevronLeft className="size-4" /></button>
        <p aria-live="polite" className="text-sm font-medium">{monthName(m, y)}</p>
        <button type="button" aria-label="Next month" onClick={() => setFocused(addMonths(focused, 1))} className="grid size-8 place-items-center rounded-md hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"><ChevronRight className="size-4" /></button>
      </div>
      <div role="grid" aria-label={monthName(m, y)} ref={grid} onKeyDown={onKey} className="grid grid-cols-7 gap-y-0.5 text-center text-xs">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d, i) => <span key={d} role="columnheader" aria-label={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]} className="py-1 text-fg-muted">{d}</span>)}
        {cells.map((date, i) => date === null ? <span key={`b${i}`} role="gridcell" /> : (
          <button
            key={date} type="button" role="gridcell" data-date={date}
            tabIndex={date === focused ? 0 : -1} aria-selected={date === value} aria-current={date === today ? "date" : undefined}
            aria-label={longName(date)} disabled={disabled(date)} onClick={() => onChange(date)}
            className={cn("mx-auto grid size-8 place-items-center rounded-md tabular hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-35 max-sm:size-10", date === today && "font-semibold ring-1 ring-border-strong", date === value && "bg-primary text-primary-foreground hover:bg-primary")}
          >{parseIso(date).d}</button>
        ))}
      </div>
    </div>
  );
}
