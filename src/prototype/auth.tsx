"use client";
import * as React from "react";
import { Building2, KeyRound, ShieldCheck, Smartphone, MapPin, ArrowLeft, Check, Mail, Fingerprint, Lock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Wordmark, PoweredByVardren } from "@/components/brand/wordmark";
import { useBrand } from "@/lib/brand-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { roles } from "@/config/roles";
import { services, dataSource } from "@/services";
import { OrganizationSelectionRequired, MfaEnrollmentRequired, type WorkspaceSession } from "@/services/contracts";
import { AccountSecurity } from "./account-security";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useVardren, D } from "./store";

type Step = "org" | "credentials" | "mfa" | "device" | "site" | "recover" | "recover-sent" | "recover-update" | "signup" | "signup-sent" | "locked";

export function AuthFlow() {
  const loginBrand = useBrand();
  const s = useVardren();
  type LoginResult = WorkspaceSession;
  const [step, setStep] = React.useState<Step>(dataSource === "api" ? "credentials" : "org");
  const [org, setOrg] = React.useState("meridian");
  const [availableOrganizations, setAvailableOrganizations] = React.useState<{ id: string; name: string; slug: string }[]>([]);
  const [id, setId] = React.useState(dataSource === "mock" ? "MOG-4417" : "");
  const [pw, setPw] = React.useState("");
  const [code, setCode] = React.useState("");
  const [mfaFactorId, setMfaFactorId] = React.useState<string>();
  const [recoveryCodes, setRecoveryCodes] = React.useState<string[]>([]);
  const [recoveryCode, setRecoveryCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const authInteraction = React.useRef(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [remember, setRemember] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [signupErrors,setSignupErrors]=React.useState<Partial<Record<"name"|"email"|"password"|"organization"|"code"|"site"|"siteCode",string>>>({});
  const clearSignupError=(field:keyof typeof signupErrors)=>setSignupErrors((errors)=>({...errors,[field]:undefined}));
  const [organizationName, setOrganizationName] = React.useState("");
  const [organizationCode, setOrganizationCode] = React.useState("");
  const [firstSite, setFirstSite] = React.useState("");
  const [firstSiteCode, setFirstSiteCode] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [newPasswordAgain, setNewPasswordAgain] = React.useState("");
  const [siteName, setSiteName] = React.useState("");
  const [siteCode, setSiteCode] = React.useState("");
  const [siteError, setSiteError] = React.useState<string | null>(null);
  const [savingSite, setSavingSite] = React.useState(false);
  const wait = (next: Step) => { setBusy(true); setTimeout(() => { setBusy(false); setStep(next); }, 700); };
  const finish = (siteId: string) => {
    s.setSiteId(siteId);
    s.nav.reset("home");
    s.setSurface("hub");
  };

  const progress = ["org", "credentials", "mfa", "device", "site"].indexOf(step);
  React.useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("auth");
    if (status === "update-password") queueMicrotask(() => setStep("recover-update"));
    if (status === "error") queueMicrotask(() => setErr("This email link is invalid or expired. Request a new link and try again."));
  }, []);
  const signIn = async () => {
    if (!id.trim() || !pw) { setErr("Enter your email and password."); return; }
    setBusy(true);
    setErr(null);
    try {
      if (dataSource === "mock") {
        setBusy(false);
        wait("mfa");
        return;
      }
      const result = await services.session.signIn({ email: id, password: pw, organizationId: availableOrganizations.length ? org : undefined,rememberMe:remember });
      if ("requiresMfa" in result) { setMfaFactorId("local"); setStep("mfa"); }
      else { applyLogin(result); setStep("site"); }
    } catch (error) {
      if(error instanceof MfaEnrollmentRequired){setStep("device");return;}
      if (error instanceof OrganizationSelectionRequired) {
        setAvailableOrganizations(error.organizations);
        setOrg(error.organizations[0]?.id ?? "");
        setStep("org");
        return;
      }
      setErr(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };
  const verifyCode = async () => {
    if (dataSource === "mock") { wait("device"); return; }
    if (!mfaFactorId || code.length !== 6) return;
    setBusy(true);
    setErr(null);
    try {
      await services.session.verifyMfa({ factorId: mfaFactorId, code });
      applyLogin(await services.session.currentWorkspace());
      setStep("site");
    } catch (error) {
      if (error instanceof OrganizationSelectionRequired) { setAvailableOrganizations(error.organizations); setOrg(error.organizations[0]?.id ?? ""); setStep("org"); }
      else setErr(error instanceof Error ? error.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };
  const applyLogin = (result: LoginResult) => {
    s.prepareWorkspace();
    D.me.id = result.officer.id;
    D.me.name = result.officer.name;
    D.me.collar = result.officer.collarNumber;
    D.me.sia = result.officer.siaLicence;
    D.me.device = "This browser · local session";
    D.ORG.name = result.organizationName;
    D.ORG.tenants.splice(0,D.ORG.tenants.length,result.organizationName);
    D.ORG.id = result.officer.organisationId;
    D.sites.splice(0, D.sites.length, ...result.sites.map((site) => ({
      ...site,env:(site.environment??s.env.id) as typeof s.env.id,client:site.client??result.organizationName,zones:site.zones?.length?site.zones:["General"],jurisdiction:(site.jurisdiction??"scotland") as typeof s.jurisdiction.id,town:site.region,
    })));
    D.incidents.splice(0, D.incidents.length, ...result.incidents);
    D.evidence.splice(0, D.evidence.length, ...result.evidence);
    s.setAuthenticatedRoleId(result.officer.roleId??({ officer: "security-officer", supervisor: "supervisor", controller: "control-operator", admin: "org-admin" } as const)[result.officer.role]);
    if(result.preferences)s.applyPreferences(result.preferences);
    s.setGrantedCapabilities(result.officer.capabilities ?? []);
    s.replaceIncidents(result.incidents);
    s.setEvidence(result.evidence);
    s.setBackendIdentity(`${result.officer.organisationId}/${result.officer.id}`);
    s.setBackendUser(result.officer.name);
  };
  React.useEffect(()=>{
    if(dataSource!=="api"||new URLSearchParams(window.location.search).has("auth"))return;
    let active=true;
    void services.session.currentWorkspace().then((result)=>{
      if(!active||authInteraction.current)return;
      applyLogin(result);setStep("site");
    }).catch((error)=>{
      if(!active||authInteraction.current)return;
      if(error instanceof OrganizationSelectionRequired){setAvailableOrganizations(error.organizations);setOrg(error.organizations[0]?.id??"");setStep("org");}
      else if(error instanceof MfaEnrollmentRequired)setStep("device");
    });
    return()=>{active=false;};
  // Restore once when the sign-in screen mounts; explicit user input takes precedence.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const createAccount = async () => {
    const errors: typeof signupErrors={};
    if(!fullName.trim())errors.name="Enter your name.";
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id.trim())||id.trim().length>254)errors.email="Enter a valid work email address.";
    if(pw.length<12)errors.password="Use at least 12 characters.";
    else if(pw.length>128)errors.password="Use no more than 128 characters.";
    if(organizationName.trim().length<2||organizationName.trim().length>120)errors.organization="Enter an organisation name of 2–120 characters.";
    if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(organizationCode.trim())||organizationCode.trim().length>120)errors.code="Enter an organisation code using letters, numbers and single hyphens, e.g. northgate-security.";
    if(firstSite.trim().length<2||firstSite.trim().length>200)errors.site="Enter a site name of 2–200 characters.";
    if(!/^[A-Z0-9-]{2,12}$/.test(firstSiteCode.trim()))errors.siteCode="Use 2–12 letters, numbers or hyphens, e.g. HQ.";
    setSignupErrors(errors);setErr(null);
    if(Object.keys(errors).length){document.getElementById("signup-"+Object.keys(errors)[0])?.focus();return;}
    setBusy(true); setErr(null);
    try {
      const setup = { email: id.trim().toLowerCase(), name: organizationName.trim(), slug: organizationCode.trim().toLowerCase(), siteName: firstSite.trim(), siteCode: firstSiteCode.trim().toUpperCase() };
      localStorage.setItem("vardren.pending-organization-setup", JSON.stringify(setup));
      const result = await services.session.signUp({ email: id, password: pw, fullName });
      setRecoveryCodes(result.recoveryCodes ?? []);
      if (result.recoveryWarning) setErr(result.recoveryWarning);
      if (result.needsEmailConfirmation) { setStep("signup-sent"); return; }
      const signedIn = await services.session.signIn({ email: id, password: pw });
      if ("requiresMfa" in signedIn) { setMfaFactorId("local"); setStep("mfa"); }
      else { applyLogin(signedIn); s.setAuthenticatedRoleId("org-admin"); setStep("site"); }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not create the account.");
    } finally { setBusy(false); }
  };
  const addFirstSite = async () => {
    setSavingSite(true); setSiteError(null);
    try {
      const site = await services.session.createSite({ name: siteName, code: siteCode, region: "", address: "" });
      D.sites.splice(0, D.sites.length, { ...site, env: s.env.id, client: D.ORG.name, zones: ["General"], jurisdiction: "scotland", town: site.region });
      finish(site.id);
    } catch (error) { setSiteError(error instanceof Error ? error.message : "Could not add the site."); }
    finally { setSavingSite(false); }
  };

  return (
    <div onClickCapture={()=>{authInteraction.current=true;}} onChangeCapture={()=>{authInteraction.current=true;}} className="auth-shell grid h-full overflow-y-auto lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="auth-brand-panel relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:flex">
        <div aria-hidden className="pointer-events-none absolute inset-0 auth-brand-orb" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 -right-20 size-[28rem] rounded-full border border-white/10" />
        <div className="relative z-10"><Wordmark tenant tone="reverse" height={30} /></div>
        <div className="relative z-10 grid gap-4">
          {loginBrand?.login.headline ? <p className="max-w-lg text-4xl font-semibold leading-[1.05] tracking-[-0.04em]">{loginBrand.login.headline}</p> : <p className="max-w-lg text-4xl font-semibold leading-[1.05] tracking-[-0.04em]">Everything your team needs.<br /><span className="text-[#c0b5ff]">In one calm workspace.</span></p>}
          <p className="max-w-sm text-white/70">{loginBrand?.login.message || "Incidents, intelligence, communications and records — connected for every shift."}</p>
          <div className="mt-3 grid max-w-sm gap-2 text-sm text-white/80">
            <p className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">One secure place for the work that matters.</p>
            <p className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">Built for teams that need clarity under pressure.</p>
          </div>
          <PoweredByVardren className="text-white/50" />
        </div>
        <div className="relative z-10 grid gap-2 text-sm text-white/60">
          <p className="flex items-center gap-2"><ShieldCheck className="size-4 text-[#c0b5ff]" /> Authorised access for your organisation.</p>
          <p className="flex items-center gap-2"><Lock className="size-4 text-[#c0b5ff]" /> Every sign-in is recorded and audited.</p>
        </div>
      </aside>

      <main className="auth-form-panel flex min-h-full flex-col bg-background">
        <div className="flex items-center justify-between p-5 lg:hidden"><Wordmark tenant tone="auto" height={26} /></div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 pb-10 lg:max-w-md lg:px-10">
          {progress >= 0 && <div className="flex gap-1.5" aria-label={`Step ${progress + 1} of 5`}>{[0, 1, 2, 3, 4].map((i) => <span key={i} className={cn("h-1 flex-1 rounded-full", i <= progress ? "bg-primary" : "bg-border")} />)}</div>}

          {step === "org" && <>
            <Head Icon={Building2} title="Sign in to Vardren" body="Choose your organisation. Your administrator may have set this up for you." />
            <div className="grid gap-2">
              {(dataSource === "api" ? availableOrganizations.map((item) => ({ id: item.id, name: item.name, meta: item.slug })) : [{ id: "meridian", name: D.ORG.name, meta: "meridian.vardren.app" }, { id: "harbour", name: "Harbour Point Facilities", meta: "harbourpoint.vardren.app" }]).map((o) => (
                <button key={o.id} onClick={() => setOrg(o.id)} className={cn("flex items-center gap-3 rounded-lg border p-3 text-left", org === o.id ? "border-primary bg-primary-subtle/50" : "border-border bg-surface")}>
                  <span className="grid size-10 place-items-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">{o.name[0]}</span>
                  <span className="flex-1"><span className="block text-sm font-semibold">{o.name}</span><span className="font-mono text-xs text-fg-muted">{o.meta}</span></span>
                  {org === o.id && <Check className="size-5 text-primary" />}
                </button>
              ))}
            </div>
            {dataSource === "mock" && <Field label="Or enter organisation code"><Input placeholder="e.g. MERIDIAN" /></Field>}
            <Button size="lg" block loading={busy} onClick={() => dataSource === "api" ? availableOrganizations.length ? (async () => { setBusy(true); try { applyLogin(await services.session.currentWorkspace(org)); setStep("site"); } catch (error) { if(error instanceof MfaEnrollmentRequired)setStep("device");else setErr(error instanceof Error ? error.message : "Could not open the selected organization."); } finally { setBusy(false); } })() : setStep("credentials") : wait("credentials")}>Continue</Button>
          </>}

          {step === "credentials" && <>
            <Back onClick={() => setStep("org")} />
            <Head Icon={KeyRound} title="Your details" body={dataSource === "api" ? "Sign in with your organisation account." : D.ORG.name} />
            {dataSource === "mock" && <Button variant="secondary" size="lg" block onClick={() => wait("mfa")}><span className="grid size-5 place-items-center rounded-sm bg-[#2563EB] text-2xs font-bold text-white">M</span> Continue with Microsoft</Button>}
            <div className="flex items-center gap-3 text-xs text-fg-muted"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
            <Field label="Email" required error={err ?? undefined}><Input type="email" value={id} onChange={(e) => { setId(e.target.value); setErr(null); }} autoComplete="username" placeholder="name@organisation.com" /></Field>
            <Field label="Password" required><Input type="password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(null); }} autoComplete="current-password" /></Field>
            <div className="flex items-center justify-between text-sm">
              <label className="inline-flex items-center gap-2"><Checkbox checked={remember} onCheckedChange={(v) => setRemember(!!v)} /> Remember me on this device</label>
              <button className="font-medium text-link" onClick={() => setStep("recover")}>Forgot password?</button>
            </div>
            <Button size="lg" block loading={busy} onClick={signIn}>Sign in</Button>
            {dataSource === "mock" && <button className="text-center text-xs text-fg-muted underline-offset-2 hover:underline" onClick={() => setStep("locked")}>Preview: locked account state</button>}
            {dataSource === "api" && <button className="text-center text-xs text-fg-muted underline-offset-2 hover:underline" onClick={() => { setErr(null); setStep("signup"); }}>Set up a new organisation</button>}
          </>}

          {step === "signup" && <>
            <Back onClick={() => setStep("credentials")} />
            <Head Icon={Building2} title="Set up your organisation" body="Create the first administrator account and add your first site." />
            <Field label="Your name" htmlFor="signup-name" required error={signupErrors.name}><Input id="signup-name" required value={fullName} onChange={(e) => { setFullName(e.target.value); clearSignupError("name"); }} autoComplete="name" aria-invalid={!!signupErrors.name}/></Field>
            <Field label="Work email" htmlFor="signup-email" required error={signupErrors.email}><Input id="signup-email" type="email" required value={id} onChange={(e) => {setId(e.target.value);clearSignupError("email");}} autoComplete="email" aria-invalid={!!signupErrors.email}/></Field>
            <Field label="Password" htmlFor="signup-password" required hint="12–128 characters" error={signupErrors.password}><Input id="signup-password" type="password" required minLength={12} value={pw} onChange={(e) => {setPw(e.target.value);clearSignupError("password");}} autoComplete="new-password" aria-invalid={!!signupErrors.password}/></Field>
            <Field label="Organisation name" htmlFor="signup-organization" required error={signupErrors.organization}><Input id="signup-organization" required value={organizationName} onChange={(e) => {setOrganizationName(e.target.value);clearSignupError("organization");}} aria-invalid={!!signupErrors.organization}/></Field>
            <Field label="Organisation code" htmlFor="signup-code" required hint="Letters, numbers and hyphens" error={signupErrors.code}><Input id="signup-code" required value={organizationCode} onChange={(e) => {setOrganizationCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-"));clearSignupError("code");}} placeholder="e.g. northgate-security" aria-invalid={!!signupErrors.code}/></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={`First ${s.terms.site.toLowerCase()}`} htmlFor="signup-site" required error={signupErrors.site}><Input id="signup-site" required value={firstSite} onChange={(e) => {setFirstSite(e.target.value);clearSignupError("site");}} aria-invalid={!!signupErrors.site}/></Field>
              <Field label="Site code" htmlFor="signup-siteCode" required hint="2–12 characters, e.g. HQ" error={signupErrors.siteCode}><Input id="signup-siteCode" required value={firstSiteCode} onChange={(e) => {setFirstSiteCode(e.target.value.toUpperCase());clearSignupError("siteCode");}} aria-invalid={!!signupErrors.siteCode}/></Field>
            </div>
            {err&&<p role="alert" className="text-sm text-critical-text">{err}</p>}
            <Button size="lg" block loading={busy} onClick={createAccount}>Create account</Button>
          </>}
          {step === "signup-sent" && <>
            <Head Icon={Mail} title="Confirm your email" body="Use the link in your email, then sign in on this device to finish setting up your organisation and first site." />
            <Button variant="secondary" size="lg" block onClick={() => setStep("credentials")}>Back to sign in</Button>
          </>}

          {step === "mfa" && <>
            <Back onClick={() => setStep("credentials")} />
            <Head Icon={ShieldCheck} title="Verify it's you" body="Enter the 6-digit code from your authenticator app." />
            {err && <p className="text-sm text-critical-text" role="alert">{err}</p>}
            <Input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="h-14 text-center font-mono text-2xl tracking-[0.5em]" placeholder="······" aria-label="Verification code" />
            <Button size="lg" block loading={busy} disabled={code.length < 6} onClick={verifyCode}>Verify</Button>
            <div className="grid gap-2 text-sm">
            </div>
          </>}

          {step === "device" && (dataSource === "api" ? <>
            <Head Icon={ShieldCheck} title="Secure your account" body="Your organisation requires an authenticator before you can open its workspace."/>
            <AccountSecurity/>
            {err&&<p role="alert" className="text-sm text-critical-text">{err}</p>}
            <Button loading={busy} onClick={async()=>{setBusy(true);try{applyLogin(await services.session.currentWorkspace());setStep("site");}catch(error){setErr(error instanceof Error?error.message:"Complete authenticator setup first.");}finally{setBusy(false);}}}>Continue to workspace</Button>
          </> : <>
            <Head Icon={Smartphone} title="Register this device" body="Vardren stores records on approved devices only, encrypted, so you can keep working without signal." />
            <div className="grid gap-2 rounded-lg border border-border bg-surface p-4 text-sm">
              <Row k="Device" v="Zebra TC58" /><Row k="Device ID" v="OPR-DEV-0193" mono /><Row k="Encryption" v={<Badge tone="success"><Check /> Enabled</Badge>} /><Row k="Screen lock" v={<Badge tone="success"><Check /> PIN set</Badge>} />
            </div>
            <p className="text-xs text-fg-muted">Your administrator can remotely wipe Vardren data from this device if it is lost. Personal data on the device is not accessed.</p>
            <Button size="lg" block loading={busy} onClick={() => wait("site")}>Register device</Button>
          </>)}

          {step === "site" && <>
            <Head Icon={MapPin} title={`Choose your ${s.terms.site.toLowerCase()}`} body={`Signed in as ${D.me.name} · ${s.role.name}`} />
            {D.sites.length > 0 ? <div className="grid gap-2">
              {D.sites.map((x) => (
                <button key={x.id} onClick={() => finish(x.id)} className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 text-left hover:border-primary">
                  <span className="grid size-10 place-items-center rounded-md bg-neutral-subtle font-mono text-xs font-semibold">{x.code}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{x.name}</span><span className="block truncate text-xs text-fg-muted">{x.client}</span></span>
                  {x.id === s.siteId && <Badge tone="info">Last used</Badge>}
                </button>
              ))}
            </div> : <div className="grid gap-3 rounded-lg border border-border bg-surface p-4">
              <p className="text-sm text-fg-secondary">Add your first site to finish organisation setup.</p>
              <Field label="Site name" error={siteError ?? undefined}><Input value={siteName} onChange={(e) => setSiteName(e.target.value)} /></Field>
              <Field label="Site code"><Input value={siteCode} onChange={(e) => setSiteCode(e.target.value.toUpperCase())} /></Field>
              <Button size="lg" block loading={savingSite} disabled={!siteName.trim() || !siteCode.trim()} onClick={addFirstSite}>Add site</Button>
            </div>}
            {dataSource === "mock" && <details className="text-sm"><summary className="cursor-pointer text-fg-muted">Prototype: sign in as a different role</summary>
              <div className="mt-2 flex flex-wrap gap-1.5">{roles.map((r) => <button key={r.id} onClick={() => s.setRoleId(r.id)} className={cn("rounded-full border px-2.5 py-1 text-xs", s.roleId === r.id ? "border-primary bg-primary-subtle" : "border-border")}>{r.name}</button>)}</div>
            </details>}
          </>}

          {step === "recover" && <>
            <Back onClick={() => setStep("credentials")} />
            <Head Icon={Mail} title="Reset your password" body={dataSource === "api" ? "Use one of your saved recovery codes to set a new password. Existing sessions will be revoked." : "Use your account recovery details."} />
            <Field label="Email" required error={err ?? undefined}><Input type="email" value={id} onChange={(e) => setId(e.target.value)} /></Field>
            {dataSource === "api" && <>
              <Field label="Recovery code"><Input value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)} autoComplete="off" /></Field>
              <Field label="New password" hint="At least 12 characters"><Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" /></Field>
            </>}
            <Button size="lg" block loading={busy} onClick={async () => {
              if (dataSource === "mock") { wait("recover-sent"); return; }
              setBusy(true); setErr(null);
              try { await services.session.resetPassword(id, { code: recoveryCode, password: newPassword }); setPw(""); setStep("credentials"); setRecoveryCode(""); setNewPassword(""); }
              catch (error) { setErr(error instanceof Error ? error.message : "Could not send the reset link."); }
              finally { setBusy(false); }
            }}>{dataSource === "api" ? "Recover account" : "Send reset link"}</Button>
          </>}
          {step === "recover-sent" && <>
            <Head Icon={Check} title="Check your email" body="If an account matches, a reset link is on its way. It expires in 30 minutes." />
            <Button variant="secondary" size="lg" block onClick={() => setStep("credentials")}>Back to sign in</Button>
          </>}
          {step === "recover-update" && <>
            <Head Icon={Lock} title="Choose a new password" body="Use at least 12 characters. This updates your Vardren sign-in." />
            <Field label="New password" error={err ?? undefined}><Input type="password" value={newPassword} onChange={(e) => { setNewPassword(e.target.value); setErr(null); }} autoComplete="new-password" /></Field>
            <Field label="Confirm password"><Input type="password" value={newPasswordAgain} onChange={(e) => setNewPasswordAgain(e.target.value)} autoComplete="new-password" /></Field>
            <Button size="lg" block loading={busy} disabled={!newPassword || newPassword !== newPasswordAgain} onClick={async () => {
              setBusy(true); setErr(null);
              try { await services.session.updatePassword(newPassword); await services.session.signOut(); window.history.replaceState({}, "", "/prototype"); setStep("credentials"); setPw(""); }
              catch (error) { setErr(error instanceof Error ? error.message : "Could not update your password."); }
              finally { setBusy(false); }
            }}>Update password</Button>
          </>}
          {step === "locked" && <>
            <Head Icon={Lock} title="Account temporarily locked" body="Too many unsuccessful attempts. Try again in 15 minutes, or contact your supervisor or administrator to unlock it." />
            <Button variant="secondary" size="lg" block onClick={() => setStep("credentials")}>Back</Button>
          </>}

          {busy && <p className="sr-only" role="status"><Loader2 /> Working</p>}
        </div>
        <Dialog open={recoveryCodes.length > 0} onOpenChange={() => {}}>
          <DialogContent>
            <DialogHeader><DialogTitle>Save your recovery codes</DialogTitle><DialogDescription>Store these privately. Each code can recover your local account if you lose access. They are shown only once.</DialogDescription></DialogHeader>
            <div className="grid gap-2 rounded-md border border-border bg-surface-sunken p-3 font-mono text-xs">{recoveryCodes.map((code) => <code key={code}>{code}</code>)}</div>
            <DialogFooter><Button onClick={() => setRecoveryCodes([])}>I have saved my codes</Button></DialogFooter>
          </DialogContent>
        </Dialog>
        <p className="px-6 pb-6 text-center text-xs text-fg-muted">Vardren · secure access for authorised personnel</p>
      </main>
    </div>
  );
}

function Head({ Icon, title, body }: { Icon: React.ElementType; title: string; body: string }) {
  return <div className="grid gap-2"><Icon className="size-7 text-primary" /><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="text-sm text-fg-secondary">{body}</p></div>;
}
function Back({ onClick }: { onClick: () => void }) {
  return <button onClick={onClick} className="inline-flex w-fit items-center gap-1 text-sm text-fg-muted hover:text-fg"><ArrowLeft className="size-4" /> Back</button>;
}
function Row({ k, v, mono }: { k: string; v: React.ReactNode; mono?: boolean }) {
  return <div className="flex items-center justify-between"><span className="text-fg-muted">{k}</span><span className={cn(mono && "font-mono text-[13px]")}>{v}</span></div>;
}
