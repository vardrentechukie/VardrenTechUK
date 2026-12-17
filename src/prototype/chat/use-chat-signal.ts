"use client";
import * as React from "react";
import { chatCall } from "@/services/api";

type Topic = { topic: string | null; live: boolean; url: string | null; key: string | null };
export type ChatSignal = { c?: string; s?: number; m?: string };

/**
 * Subscribes to this person's own live topic. The signal carries no message text, only "channel X changed" and, for edits, reactions and pins,
 * the id of the message that changed. Returns whether the socket is currently connected. Callers keep a slow refresh as a fallback.
 */
export function useChatSignal(identity: string | undefined, onSignal: (signal: ChatSignal) => void) {
  const [live, setLive] = React.useState(false);
  const handler = React.useRef(onSignal);
  React.useLayoutEffect(() => { handler.current = onSignal; }, [onSignal]);
  React.useEffect(() => {
    if (!identity) return;
    let channel: { unsubscribe: () => void } | null = null, dead = false;
    void (async () => {
      try {
        const topic = await chatCall<Topic>("chat.topic");
        if (dead || !topic.live || !topic.topic || !topic.url || !topic.key) return;
        const { createClient } = await import("@supabase/supabase-js");
        const client = createClient(topic.url, topic.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, realtime: { params: { eventsPerSecond: 10 } } });
        const subscription = client.channel(topic.topic, { config: { broadcast: { self: false } } })
          .on("broadcast", { event: "chat" }, ({ payload }: { payload: ChatSignal }) => handler.current(payload))
          .subscribe((status: string) => { if (!dead) setLive(status === "SUBSCRIBED"); });
        channel = { unsubscribe: () => { void subscription.unsubscribe(); void client.removeAllChannels(); } };
      } catch { setLive(false); }
    })();
    return () => { dead = true; setLive(false); channel?.unsubscribe(); };
  }, [identity]);
  return live;
}
