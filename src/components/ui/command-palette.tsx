"use client";
import * as React from "react";
import { Dialog } from "radix-ui";
import { CornerDownLeft, Search } from "lucide-react";
import { Kbd } from "./kbd";
import { cn } from "@/lib/utils";

export type Command = { id: string; label: string; group?: string; hint?: string; keywords?: string; icon?: React.ReactNode; onSelect: () => void };

/**
 * Global search and quick actions (Ctrl or Cmd + K). The caller supplies only what the person is already allowed to open,
 * so the palette never lists anything that navigation would not. It is a shortcut: every command must also exist in the interface.
 */
export function CommandPalette({ open, onOpenChange, commands, placeholder = "Search pages and actions", emptyText = "Nothing found" }: { open: boolean; onOpenChange: (open: boolean) => void; commands: readonly Command[]; placeholder?: string; emptyText?: string }) {
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const listId = React.useId();
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = commands.filter((command) => { const hay = `${command.label} ${command.group ?? ""} ${command.keywords ?? ""}`.toLowerCase(); return terms.every((term) => hay.includes(term)); }).slice(0, 40);
  const run = (command: Command | undefined) => { if (!command) return; onOpenChange(false); command.onSelect(); };
  const groups = [...new Set(shown.map((command) => command.group ?? ""))];
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) { setQuery(""); setActive(0); } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-(--z-dialog) bg-overlay" />
        <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-[12vh] z-(--z-dialog) w-[min(36rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-surface-raised shadow-overlay outline-none">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="size-4 text-fg-muted" aria-hidden />
            <input
              autoFocus role="combobox" aria-expanded aria-controls={listId} aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined} aria-label={placeholder} placeholder={placeholder} value={query}
              onChange={(event) => { setQuery(event.target.value); setActive(0); }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") { event.preventDefault(); setActive((i) => Math.min(shown.length - 1, i + 1)); }
                else if (event.key === "ArrowUp") { event.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
                else if (event.key === "Enter") { event.preventDefault(); run(shown[active]); }
              }}
              className="h-12 flex-1 bg-transparent text-md outline-none placeholder:text-fg-muted sm:text-sm"
            />
            <Kbd>Esc</Kbd>
          </div>
          <div id={listId} role="listbox" className="max-h-[50vh] overflow-auto p-1.5">
            {shown.length === 0 && <p className="px-3 py-8 text-center text-sm text-fg-muted">{emptyText}</p>}
            {groups.map((group) => (
              <div key={group || "none"} role="group" aria-label={group || undefined}>
                {group && <p className="px-2 pb-1 pt-2 text-2xs font-medium uppercase tracking-wide text-fg-muted">{group}</p>}
                {shown.map((command, index) => command.group !== group && (command.group ?? "") !== group ? null : (
                  <div key={command.id} id={`${listId}-${index}`} role="option" aria-selected={index === active} onMouseEnter={() => setActive(index)} onClick={() => run(command)} className={cn("flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm", index === active && "bg-surface-hover")}>
                    {command.icon && <span className="text-fg-muted [&_svg]:size-4" aria-hidden>{command.icon}</span>}
                    <span className="truncate">{command.label}</span>
                    {command.hint && <span className="ml-auto truncate text-xs text-fg-muted">{command.hint}</span>}
                    {index === active && !command.hint && <CornerDownLeft className="ml-auto size-3.5 text-fg-muted" aria-hidden />}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
