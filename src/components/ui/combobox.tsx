"use client";
import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "@/lib/utils";

export type ComboOption = { value: string; label: string; hint?: string };

/**
 * A searchable single-choice list for long option sets (officers, sites, clients). Options are filtered locally from what the
 * caller supplies; for server-searched lists pass `onQueryChange` and filter upstream (set `filter={false}`).
 */
export function Combobox({ options, value, onValueChange, placeholder = "Select", searchPlaceholder = "Search", emptyText = "No matches", filter = true, onQueryChange, "aria-label": ariaLabel, id, className }: { options: readonly ComboOption[]; value: string | null; onValueChange: (value: string) => void; placeholder?: string; searchPlaceholder?: string; emptyText?: string; filter?: boolean; onQueryChange?: (query: string) => void; "aria-label"?: string; id?: string; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const listId = React.useId();
  const shown = filter ? options.filter((option) => `${option.label} ${option.hint ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())) : options;
  const selected = options.find((option) => option.value === value);
  const pick = (option: ComboOption) => { onValueChange(option.value); setOpen(false); setQuery(""); };
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) { setQuery(""); onQueryChange?.(""); } setActive(0); }}>
      <PopoverTrigger asChild>
        <button type="button" id={id} role="combobox" aria-expanded={open} aria-controls={open ? listId : undefined} aria-haspopup="listbox" aria-label={ariaLabel} className={cn("flex h-11 w-full items-center justify-between gap-2 rounded-md border border-border-strong bg-surface-raised px-3 text-md text-fg focus-visible:border-focus sm:h-9 sm:text-sm", className)}>
          <span className={cn("truncate", !selected && "text-fg-muted")}>{selected?.label ?? placeholder}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-fg-muted" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-56 p-0">
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 text-fg-muted" aria-hidden />
          <input
            autoFocus value={query} placeholder={searchPlaceholder} aria-label={searchPlaceholder} aria-controls={listId} aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
            onChange={(event) => { setQuery(event.target.value); onQueryChange?.(event.target.value); setActive(0); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") { event.preventDefault(); setActive((i) => Math.min(shown.length - 1, i + 1)); }
              else if (event.key === "ArrowUp") { event.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
              else if (event.key === "Enter" && shown[active]) { event.preventDefault(); pick(shown[active]); }
            }}
            className="h-10 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-muted"
          />
        </div>
        <ul id={listId} role="listbox" className="max-h-64 overflow-auto p-1">
          {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-fg-muted">{emptyText}</li>}
          {shown.map((option, index) => (
            <li key={option.value} id={`${listId}-${index}`} role="option" aria-selected={option.value === value} onMouseEnter={() => setActive(index)} onClick={() => pick(option)} className={cn("flex min-h-9 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm", index === active && "bg-surface-hover")}>
              <Check className={cn("size-4 shrink-0", option.value === value ? "opacity-100" : "opacity-0")} aria-hidden />
              <span className="truncate">{option.label}</span>
              {option.hint && <span className="ml-auto truncate text-xs text-fg-muted">{option.hint}</span>}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
