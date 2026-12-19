"use client";
import * as React from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { accessCall } from "@/services/api";
import { cn } from "@/lib/utils";
import { can, type PlatformRole, type Permission } from "@/domain/platform/roles";

export class ApiError extends Error { constructor(message: string, public status: number, public code?: string) { super(message); } }

/** One call to the platform API. The server decides everything; the browser only asks. */
export async function call<T>(action: string, input: unknown = null): Promise<T> {
  const response = await fetch("/api/platform", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, input }) });
  const body = (await response.json().catch(() => ({}))) as { result?: T; error?: string; details?: { code?: string } };
  if (!response.ok) throw new ApiError(body.error ?? "Request failed.", response.status, body.details?.code);
  return body.result as T;
}

const london = { timeZone: "Europe/London" } as const;
export const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { ...london, dateStyle: "medium", timeStyle: "short" });
export const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { ...london, hour: "2-digit", minute: "2-digit" });
export const ago = (iso: string | null, now: number) => { if (!iso) return "No activity"; const s = Math.max(0, (now - Date.parse(iso)) / 1000); return s < 90 ? "Just now" : s < 5400 ? `${Math.round(s / 60)}m ago` : s < 129600 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`; };

export type Loaded<T> = { data: T | null; error: ApiError | null; loading: boolean; reload: () => void };
/** Loads data for a page and reloads when the input changes or after a change is made. */
export function useAdminData<T>(action: string, input: unknown = null): Loaded<T> {
  const key = JSON.stringify(input);
  const [state, setState] = React.useState<{ data: T | null; error: ApiError | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the loading flag is set before the request starts
    setState((current) => ({ ...current, loading: true }));
    call<T>(action, JSON.parse(key)).then((data) => { if (live) setState({ data, error: null, loading: false }); })
      .catch((error: unknown) => { if (live) setState({ data: null, error: error instanceof ApiError ? error : new ApiError("The console could not load.", 0), loading: false }); });
    return () => { live = false; };
  }, [action, key, tick]);
  return { ...state, reload: React.useCallback(() => setTick((value) => value + 1), []) };
}

type Notice = { tone: "ok" | "bad"; text: string } | null;
type Actions = { role: PlatformRole; change: (run: () => Promise<unknown>, done: string, after?: () => void) => Promise<void>; notice: Notice; dismiss: () => void };
const Context = React.createContext<Actions | null>(null);
export const useAdminActions = () => { const value = React.useContext(Context); if (!value) throw new Error("AdminActions is missing."); return value; };

/** Runs a change. If a fresh PIN is needed it asks once, then runs the same change again. */
export function AdminActions({ role, children }: { role: PlatformRole; children: React.ReactNode }) {
  const [notice, setNotice] = React.useState<Notice>(null);
  const [pinFor, setPinFor] = React.useState<null | (() => Promise<void>)>(null);
  const change = React.useCallback<Actions["change"]>(async (run, done, after) => {
    const attempt = async (): Promise<void> => {
      try { const result = await run(); setNotice({ tone: "ok", text: typeof result === "string" ? result : done }); after?.(); }
      catch (error) {
        if (error instanceof ApiError && error.code === "STEP_UP_REQUIRED") { setPinFor(() => attempt); return; }
        if (error instanceof ApiError && error.code === "STEP_UP_NO_PIN") { setNotice({ tone: "bad", text: "Set a PIN from the account menu in the main app, then try again." }); return; }
        setNotice({ tone: "bad", text: error instanceof Error ? error.message : "That did not work." });
      }
    };
    await attempt();
  }, []);
  const value = React.useMemo(() => ({ role, change, notice, dismiss: () => setNotice(null) }), [role, change, notice]);
  return <Context.Provider value={value}>{children}<PinDialog open={pinFor !== null} onCancel={() => setPinFor(null)} onConfirmed={() => { const retry = pinFor; setPinFor(null); void retry?.(); }} /></Context.Provider>;
}

/** Whether this person's role allows something. Only hides controls: the server checks every action itself. */
export const useCan = (permission: Permission) => can(useAdminActions().role, permission);

export function NoticeBar() {
  const { notice, dismiss } = useAdminActions();
  if (!notice) return null;
  return <div role="status" className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-sm", notice.tone === "ok" ? "border-success/30 bg-success-subtle text-success-subtle-foreground" : "border-critical/30 bg-critical-subtle text-critical-subtle-foreground")}>
    <span className="min-w-0 flex-1 break-words">{notice.text}</span><button className="shrink-0 text-xs underline" onClick={dismiss}>Dismiss</button></div>;
}

function PinDialog({ open, onCancel, onConfirmed }: { open: boolean; onCancel: () => void; onConfirmed: () => void }) {
  const [pin, setPin] = React.useState(""); const [error, setError] = React.useState(""); const [busy, setBusy] = React.useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the dialog's fields when it closes
  React.useEffect(() => { if (!open) { setPin(""); setError(""); } }, [open]);
  const submit = async () => { setBusy(true); setError(""); try { await accessCall("access.stepUp", { pin }); onConfirmed(); } catch (e) { setError(e instanceof Error ? e.message : "That PIN was not accepted."); } finally { setBusy(false); } };
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onCancel(); }}><DialogContent>
      <DialogHeader><DialogTitle className="flex items-center gap-2"><KeyRound className="size-4" /> Confirm with your PIN</DialogTitle><DialogDescription>Changes made from the platform console need a fresh PIN confirmation.</DialogDescription></DialogHeader>
      <Input type="password" inputMode="numeric" autoComplete="off" autoFocus aria-label="PIN" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} onKeyDown={(event) => { if (event.key === "Enter" && pin.length >= 4) void submit(); }} />
      {error && <p role="alert" className="text-sm text-critical-text">{error}</p>}
      <DialogFooter><Button variant="secondary" onClick={onCancel}>Cancel</Button><Button loading={busy} disabled={pin.length < 4} onClick={() => void submit()}>Confirm</Button></DialogFooter>
    </DialogContent></Dialog>
  );
}
