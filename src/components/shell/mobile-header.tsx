"use client";
import * as React from "react";
import { Bell, MapPin, Wifi, WifiOff, ChevronDown, RefreshCw } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAppHeader } from "@/lib/use-app-header";

export type Connectivity = "online" | "offline" | "syncing";
export type DutyStatus = "on-duty" | "on-break" | "off-duty" | "assisting";

const dutyLabel: Record<DutyStatus, { label: string; dot: string }> = {
  "on-duty": { label: "On duty", dot: "bg-success" },
  "on-break": { label: "On break", dot: "bg-warning" },
  "off-duty": { label: "Off duty", dot: "bg-nav-muted" },
  assisting: { label: "Assisting", dot: "bg-nav-active" },
};

export function MobileHeader({ site, connectivity, unread, officer, duty, onSiteClick, onNotifications, onProfile, className,organizationName,logo }: {
  organizationName?:string;logo?:string;
  site: string; connectivity: Connectivity; unread: number; officer: string; duty: DutyStatus;
  onSiteClick?: () => void; onNotifications?: () => void; onProfile?: () => void; className?: string;
}) {
  const ConnIcon = connectivity === "offline" ? WifiOff : connectivity === "syncing" ? RefreshCw : Wifi;
  const d = dutyLabel[duty];
  const headerRef = useAppHeader<HTMLElement>();
  return (
    <header ref={headerRef} className={cn("rounded-b-[28px] bg-deep-navy pt-[env(safe-area-inset-top)] text-white shadow-overlay", className)}>
      <div className="flex h-12 items-center gap-2 px-3">
        {logo&&<img src={logo} alt="Organisation logo" className="max-h-7 max-w-16 object-contain"/>}
        <Wordmark tenant tone="reverse" height={18} />
        {organizationName&&<span className="truncate text-xs text-white/60">{organizationName}</span>}
        <div className="ml-auto flex items-center">
          <span
            className={cn("grid size-10 place-items-center", connectivity === "offline" ? "text-warning" : "text-white/60")}
            role="img"
            aria-label={connectivity === "offline" ? "Offline" : connectivity === "syncing" ? "Syncing" : "Online"}
          >
            <ConnIcon className={cn("size-[18px]", connectivity === "syncing" && "animate-spin")} />
          </span>
          <button onClick={onNotifications} className="relative grid size-10 place-items-center rounded-full hover:bg-white/10" aria-label={`Notifications, ${unread} unread`}>
            <Bell className="size-5" />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold">{unread > 9 ? "9+" : unread}</span>}
          </button>
          <button onClick={onProfile} className="relative ml-0.5 grid size-10 place-items-center rounded-full hover:bg-white/10" aria-label={`${officer}, ${d.label}`}>
            <Avatar name={officer} size={30} className="bg-white/15 text-white" />
            <span className={cn("absolute bottom-1.5 right-1.5 size-2.5 rounded-full ring-2 ring-deep-navy", d.dot)} />
          </button>
        </div>
      </div>
      <button onClick={onSiteClick} className="flex h-9 w-full items-center gap-2 border-t border-white/10 px-3 text-left text-sm">
        <MapPin className="size-4 text-white/60" aria-hidden />
        <span className="truncate font-medium">{site}</span>
        <ChevronDown className="size-4 text-white/60" aria-hidden />
        <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-white/60">
          <span className={cn("size-2 rounded-full", d.dot)} /> {d.label}
        </span>
      </button>
    </header>
  );
}
