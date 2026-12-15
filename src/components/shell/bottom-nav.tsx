"use client";
import * as React from "react";
import { CalendarCheck, MessagesSquare, FolderOpen, Menu } from "lucide-react";
import { cn } from "@/lib/utils";

export type BottomTab = "home" | "shift" | "comms" | "activity" | "launcher" | "create" | "profile" | "records-hub" | "more";
const tabs: { id: BottomTab; label: string; Icon: React.ElementType }[] = [
  { id: "home", label: "Today", Icon: CalendarCheck },
  { id: "records-hub", label: "Records", Icon: FolderOpen },
  { id: "comms", label: "Chat", Icon: MessagesSquare },
  { id: "more", label: "More", Icon: Menu },
];

export function BottomNav({ active, onChange, activityCount, className }: { active: BottomTab; onChange: (t: BottomTab) => void; activityCount?: number; className?: string }) {
  return (
    <nav aria-label="Primary" className={cn("px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-1", className)}>
      <ul className="soft-panel grid grid-cols-4 gap-1 rounded-full p-1.5 shadow-overlay">
        {tabs.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <li key={id}>
              <button
                onClick={() => onChange(id)}
                aria-current={isActive ? "page" : undefined}
                className={cn("relative flex h-14 min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-full text-2xs font-medium transition-colors", isActive ? "text-fg" : "text-fg-muted hover:text-fg")}
              >
                {isActive && <span className="absolute inset-0 -z-10 rounded-full bg-surface-raised shadow-xs" aria-hidden />}
                <span className="relative">
                  <Icon className={cn("size-[22px]", isActive && "text-primary")} strokeWidth={isActive ? 2.1 : 1.6} />
                  {id === "more" && activityCount ? <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{activityCount}</span> : null}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
