"use client";
import * as React from "react";
import { CalendarDays } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Calendar, formatUk, parseUk, type IsoDate } from "./calendar";
import { cn } from "@/lib/utils";

const todayLocal = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`; };

/**
 * A date field: type the date as dd/mm/yyyy or pick it from the calendar. The value is an ISO "YYYY-MM-DD" string, never a Date,
 * so it is the same in every time zone. `today` can be supplied (for example the organisation's today) and defaults to the device date.
 */
export function DatePicker({ value, onChange, min, max, today, id, "aria-label": ariaLabel, "aria-invalid": invalid, disabled, className }: { value: IsoDate | null; onChange: (value: IsoDate | null) => void; min?: IsoDate; max?: IsoDate; today?: IsoDate; id?: string; "aria-label"?: string; "aria-invalid"?: boolean; disabled?: boolean; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState(value ? formatUk(value) : "");
  const [prev, setPrev] = React.useState(value);
  if (value !== prev) { setPrev(value); setText(value ? formatUk(value) : ""); }
  const commit = (raw: string) => {
    if (!raw.trim()) { onChange(null); return; }
    const parsed = parseUk(raw);
    if (parsed && (!min || parsed >= min) && (!max || parsed <= max)) onChange(parsed); else setText(value ? formatUk(value) : "");
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn("flex h-11 items-center rounded-md border border-border-strong bg-surface-raised focus-within:border-focus sm:h-9 aria-[invalid=true]:border-critical", className)} aria-invalid={invalid}>
        <input
          id={id} inputMode="numeric" autoComplete="off" placeholder="dd/mm/yyyy" aria-label={ariaLabel} aria-invalid={invalid} disabled={disabled}
          value={text} onChange={(event) => setText(event.target.value)} onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") commit(text); if (event.key === "ArrowDown" && event.altKey) setOpen(true); }}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-md outline-none placeholder:text-fg-muted sm:text-sm"
        />
        <PopoverTrigger asChild>
          <button type="button" disabled={disabled} aria-label="Choose date" className="grid h-full w-10 place-items-center text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-focus"><CalendarDays className="size-4" /></button>
        </PopoverTrigger>
      </div>
      <PopoverContent className="w-auto" align="end">
        <Calendar value={value} min={min} max={max} today={today ?? todayLocal()} onChange={(next) => { onChange(next); setOpen(false); }} />
      </PopoverContent>
    </Popover>
  );
}
