"use client";
import { SuiteError } from "./client";

const selectionKey = "vardren.selected-organization";
const organization = () => (typeof window === "undefined" ? undefined : sessionStorage.getItem(selectionKey) ?? undefined);

export type TheoAction = { id: string; conversationId: string; tool: string; summary: string; preview: Record<string, unknown>; status: "pending" | "executing" | "executed" | "rejected" | "expired" | "failed"; expiresAt: string; failure: string | null };
export type TheoMessage = { id: string; role: "user" | "assistant"; content: string; sources: string[]; createdAt?: string };
export type TheoEvent =
  | { type: "conversation"; id: string; title: string }
  | { type: "delta"; text: string }
  | { type: "tool"; name: string; label: string; outcome: string }
  | { type: "proposal"; action: TheoAction }
  | { type: "done"; messageId: string; sources: string[] }
  | { type: "error"; message: string };

export async function theoRpc<T>(action: "conversations" | "conversation" | "archive" | "decide", input: unknown = null): Promise<T> {
  const response = await fetch("/api/theo/rpc", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, organizationId: organization(), input }) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("vardren:session-expired"));
    throw new SuiteError(body.error ?? "That could not be completed.", response.status);
  }
  return body.result as T;
}

/** Sends one message and reports each streamed event. Resolves when the stream ends. */
export async function theoChat(message: string, conversationId: string | undefined, onEvent: (event: TheoEvent) => void, signal?: AbortSignal) {
  const response = await fetch("/api/theo/chat", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ organizationId: organization(), conversationId, message }), signal });
  if (!response.ok || !response.body) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("vardren:session-expired"));
    throw new SuiteError(body.error ?? "Theo could not complete that.", response.status);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) onEvent(JSON.parse(line) as TheoEvent);
    }
  }
}
