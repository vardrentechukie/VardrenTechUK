"use client";
import * as React from "react";
import { Check, Copy, Smartphone } from "lucide-react";
import { authClient } from "@/lib/local-auth/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { cleanAuthenticatorCode, enrolmentStage, groupSetupKey, totpSecretFromUri } from "@/domain/authenticator-enrolment";

/**
 * Mandatory two-step sign-in setup, shown before a workspace opens. Three steps: confirm your password and get a setup key,
 * enter the six-digit code from your authenticator app, save the backup codes. Nothing here can be skipped: the workspace
 * stays closed on the server until the code has been verified.
 */
export function AuthenticatorEnrolment({ onComplete }: { onComplete: () => void | Promise<void> }) {
  const [password, setPassword] = React.useState("");
  const [setup, setSetup] = React.useState<{ key: string; uri: string; backupCodes: string[] }>();
  const [code, setCode] = React.useState("");
  const [backupCodes, setBackupCodes] = React.useState<string[]>([]);
  const [saved, setSaved] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const stage = enrolmentStage({ setupKey: setup?.key ?? "", backupCodesPending: backupCodes.length > 0 });
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong. Try again."); } finally { setBusy(false); }
  };
  const start = () => run(async () => {
    const { data, error: failure } = await authClient.twoFactor.enable({ password, method: "totp" });
    if (failure || !data) throw new Error(failure?.message || "Could not start setup. Check your password and try again.");
    if (data.method !== "totp") throw new Error("Setup did not return a setup key. Try again.");
    const key = totpSecretFromUri(data.totpURI);
    if (!key) throw new Error("Setup did not return a usable setup key. Try again.");
    setSetup({ key, uri: data.totpURI, backupCodes: data.backupCodes }); setPassword("");
  });
  const verify = () => run(async () => {
    if (!setup) return;
    const { error: failure } = await authClient.twoFactor.verifyTotp({ code, trustDevice: false });
    if (failure) throw new Error(failure.message || "That code did not work. Check the time on your phone and try the next code.");
    setBackupCodes(setup.backupCodes); setSetup(undefined); setCode("");
  });
  const finish = () => run(async () => { await onComplete(); });

  return <div className="grid gap-4 rounded-2xl border border-border bg-surface p-4" aria-live="polite">
    <ol className="flex gap-2 text-xs font-medium text-fg-muted" aria-label="Setup progress">
      {([["password", "1. Get setup key"], ["verify", "2. Enter code"], ["backup-codes", "3. Save backup codes"]] as const).map(([id, label]) => <li key={id} aria-current={stage === id ? "step" : undefined} className={stage === id ? "text-fg" : undefined}>{label}</li>)}
    </ol>
    {stage === "password" && <>
      <p className="text-sm text-fg-secondary">You need an authenticator app on your phone, such as Microsoft Authenticator, Google Authenticator or 1Password. Confirm your password to get your setup key.</p>
      <Field label="Your account password" htmlFor="enrol-password" required><Input id="enrol-password" type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && password && !busy) void start(); }} autoComplete="current-password" /></Field>
      <Button size="lg" block loading={busy} disabled={!password} onClick={start}>Get setup key</Button>
      {!password && <p className="text-xs text-fg-muted">Enter your password to continue.</p>}
    </>}
    {stage === "verify" && setup && <>
      <p className="text-sm text-fg-secondary">In your authenticator app choose <strong>Add account</strong>, then <strong>Enter a setup key</strong> and type the key below (on a phone you can use the link instead). Then enter the six-digit code the app shows.</p>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-sunken p-3">
        <code className="min-w-0 flex-1 break-all font-mono text-sm" aria-label="Setup key">{groupSetupKey(setup.key)}</code>
        <Button type="button" variant="secondary" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(setup.key); setCopied(true); } catch { setCopied(false); } }}>{copied ? <><Check aria-hidden /> Copied</> : <><Copy aria-hidden /> Copy</>}</Button>
      </div>
      <a className="inline-flex items-center gap-2 text-sm font-medium text-link hover:underline" href={setup.uri}><Smartphone className="size-4" aria-hidden /> Open in my authenticator app</a>
      <Field label="Six-digit code from the app" htmlFor="enrol-code" required><Input id="enrol-code" autoFocus inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(cleanAuthenticatorCode(e.target.value))} onKeyDown={(e) => { if (e.key === "Enter" && code.length === 6 && !busy) void verify(); }} autoComplete="one-time-code" /></Field>
      <Button size="lg" block loading={busy} disabled={code.length !== 6} onClick={verify}>Verify and turn on</Button>
    </>}
    {stage === "backup-codes" && <>
      <p className="text-sm font-medium">Authenticator turned on. Save these backup codes somewhere private.</p>
      <p className="text-sm text-fg-secondary">Each works once if you lose your phone. They are shown only now.</p>
      <ol className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface-sunken p-3 font-mono text-sm">{backupCodes.map((value) => <li key={value}><code>{value}</code></li>)}</ol>
      <label className="inline-flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I have saved these codes</label>
      <Button size="lg" block loading={busy} disabled={!saved} onClick={finish}>Continue to workspace</Button>
    </>}
    {error && <p role="alert" className="text-sm text-critical-text">{error}</p>}
  </div>;
}
