"use client";
import { SecureAccess } from "@/components/secure-access/secure-access";
import * as React from "react";
import { Info, ArrowRight } from "lucide-react";
import { Toaster } from "@/components/ui/toast";
import { Switch } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { roles } from "@/config/roles";
import { environments } from "@/config/environments";
import { jurisdictions, type JurisdictionId } from "@/config/jurisdictions";
import { VardrenStore, useVardren, type Surface } from "./store";
import { MobileApp } from "./mobile/shell";
import { AuthFlow } from "./auth";
import { Onboarding } from "./onboarding/onboarding";
import { onboardingApi } from "./onboarding/api";
import { ManageApp } from "./manage/manage";
import { CommandApp } from "./command/command";
import { PortalApp } from "./portal/portal";
import { useDevice } from "@/lib/use-device";
import { isOfficeRole } from "./office-role";
import { dataSource, services } from "@/services";
import { EmptyState, ErrorState } from "@/components/patterns/states";
import { toast } from "@/components/ui/toast";
import { Splash } from "@/components/brand/splash";
import { persistOperationalWrites } from "./operational-collection";

export function Prototype() {
  return (
    <VardrenStore>
      <Frame />
      <Toaster />
    </VardrenStore>
  );
}

function Frame() {
  const s = useVardren();
  const setSurface = s.setSurface;
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("auth") === "update-password") setSurface("auth");
  }, [setSurface]);
  React.useEffect(()=>{const expired=()=>{void persistOperationalWrites().catch(()=>toast({tone:"critical",title:"Pending changes could not be saved",description:"Keep this device open and retry sync after signing in."}));s.prepareWorkspace();s.setBackendIdentity(null);s.setBackendUser(null);s.setSurface("auth");};window.addEventListener("vardren:session-expired",expired);return()=>window.removeEventListener("vardren:session-expired",expired);},[s.prepareWorkspace,s.setBackendIdentity,s.setBackendUser,s.setSurface]);
  const go = (id: Surface | "admin") => {
    if (dataSource === "api" && !s.backendUser && id !== "auth") { s.setSurface("auth"); return; }
    if (dataSource === "api" && ((id === "manage" && !(s.can("admin") || s.can("ops.supervise") || s.can("command"))) || ((id === "admin" || id === "onboarding") && !s.can("admin")) || (id === "command" && !s.can("command")) || (id === "portal" && !s.can("reports") && !s.can("admin")))) {
      toast({ tone: "warning", title: "Access restricted", description: "Your organization has not assigned access to this workspace." }); return;
    }
    if (id === "admin") { s.setSurface("portal"); s.setPortalSection("Administration"); return; }
    if (id === "portal" && s.portalSection === "Administration") s.setPortalSection("Overview");
    s.setSurface(id);
  };
  // The right workspace is chosen from the device and the person's role, never from a menu.
  //  - Administrators and office roles get the full workspace (every application) on every device, phones included.
  //  - Officers, supervisors and the control room get the mobile app on a phone and the desktop workspace on a wider screen.
  // After sign-in (surface "hub") we pick one; afterwards we only switch when the device itself changes (rotation, window resize, a different screen).
  const device = useDevice();
  const lastDevice = React.useRef<typeof device | null>(null);
  const office = isOfficeRole(s.can);
  const canDesktop = office || s.can("reports") || s.can("ops.supervise") || s.can("command");
  const target = (office || (device === "desktop" && canDesktop)) ? "portal" : "mobile";
  React.useEffect(() => {
    const changed = lastDevice.current !== null && lastDevice.current !== device;
    lastDevice.current = device;
    if (s.surface === "hub") { go(target); return; }
    if (!changed) return;
    if (s.surface === "portal" || s.surface === "mobile") go(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device, s.surface, target]);
  const redirectOfficer = dataSource === "api" && !!s.backendUser && s.frontline && s.surface !== "auth";
  React.useEffect(() => { if (redirectOfficer) window.location.replace("/officer/home"); }, [redirectOfficer]);
  if (redirectOfficer) return <Splash message="Opening your officer workspace" />;
  const leave = () => { void services.session.signOut().catch(() => undefined).finally(() => window.location.reload()); };
  return (
    <div className="flex h-dvh flex-col bg-background text-fg">
      {dataSource === "api" && s.backendUser && s.surface !== "auth" && <SecureAccess identity={s.backendUser} organisation={String((s.site as { name?: string } | undefined)?.name ?? "")} onUnlocked={s.retryRecords} onSignOut={leave} onSwitchAccount={leave} />}
      <div className="min-h-0 flex-1">
        {dataSource === "api" && s.surface !== "auth" && !s.recordsReady
          ? (s.loadError ? <ErrorState title="Records could not load" body={s.loadError} onRetry={s.retryRecords} /> : <Splash message="Loading your workspace" />)
          : <>
        {s.surface === "hub" && <Splash />}
        {s.surface === "auth" && <AuthFlow />}
        {s.surface === "onboarding" && <Onboarding api={onboardingApi} onDone={() => { s.setSurface("hub"); window.location.reload(); }} onLater={() => s.setSurface("hub")} />}
        {s.surface === "mobile" && <MobileStage />}
        {s.surface === "command" && <CommandApp />}
        {s.surface === "portal" && <PortalApp />}
        {s.surface === "manage" && <ManageApp />}
        </>}
      </div>
    </div>
  );
}

/* ---------- Mobile ---------- */
function MobileStage() {
  return (
    <div className="flex h-full justify-center overflow-hidden bg-background lg:p-6">
      <div className="relative h-full w-full max-w-[430px] overflow-hidden bg-background lg:h-[min(880px,100%)] lg:rounded-[2.4rem] lg:border-[10px] lg:border-deep-navy lg:shadow-2xl">
        <MobileApp />
      </div>
    </div>
  );
}

/* ---------- Hub ---------- */
