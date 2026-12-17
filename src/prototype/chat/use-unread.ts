"use client";
import * as React from "react";
import { dataSource } from "@/services";
import { chatCall } from "@/services/api";
import { useVardren } from "../store";
import { useChatSignal } from "./use-chat-signal";

/**
 * Total unread messages across the conversations this person can read. Updates the moment the live signal arrives, and falls back to a
 * quiet refresh (every 2 minutes when live, every 30 seconds when not) that only runs while the page is visible.
 */
export function useChatUnread(enabled = true) {
  const identity = useVardren().backendIdentity ?? undefined;
  const [count, setCount] = React.useState(0);
  const active = enabled && dataSource === "api" && Boolean(identity);
  const load = React.useCallback(async () => {
    if (document.hidden) return;
    try { const channels = await chatCall<{ unread: number }[]>("chat.channels"); setCount(channels.reduce((sum, channel) => sum + channel.unread, 0)); } catch { /* keeps the last count */ }
  }, []);
  const live = useChatSignal(active ? identity : undefined, load);
  React.useEffect(() => {
    if (!active) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the count when the screen opens
    void load();
    const timer = window.setInterval(() => void load(), live ? 120_000 : 30_000);
    const visible = () => { if (!document.hidden) void load(); };
    document.addEventListener("visibilitychange", visible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [active, live, load]);
  return count;
}
