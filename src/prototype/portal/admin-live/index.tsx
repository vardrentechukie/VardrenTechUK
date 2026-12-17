"use client";
import * as React from "react";
import { Building2,Languages,MapPin,Users,ShieldCheck,Smartphone,ClipboardList,Tags,BellRing,GitBranch,Archive,ScrollText,Plug,Palette,Lock,MessagesSquare,Boxes } from "lucide-react";
import { RestrictedState } from "@/components/patterns/states";
import { cn } from "@/lib/utils";
import { useVardren } from "../../store";
import { AdminProvider } from "./provider";
import { OrganizationSettings,TerminologySettings,PermissionsSettings,CategoriesSettings,NotificationsSettings,ApprovalsSettings,RetentionSettings,FormsSettings } from "./configuration";
import { SitesSettings,UsersSettings,ChannelsSettings,DevicesSettings } from "./directories";
import { BrandExperience } from "./brand-experience";
import { Applications } from "../../suite/applications";
import { BrandingSettings,IntegrationsSettings,SecuritySettings,AuditSettings } from "./system";

const sections=[
  ["org","Organisation and officer apps",Building2,OrganizationSettings],["apps","Modules",Boxes,()=><Applications embedded/>],["terms","Terminology",Languages,TerminologySettings],
  ["sites","Sites",MapPin,SitesSettings],["users","Users",Users,UsersSettings],["roles","Roles and permissions",ShieldCheck,PermissionsSettings],
  ["channels","Communications",MessagesSquare,ChannelsSettings],["devices","Sessions and devices",Smartphone,DevicesSettings],
  ["forms","Forms",ClipboardList,FormsSettings],["categories","Incident categories",Tags,CategoriesSettings],
  ["notifications","Notification rules",BellRing,NotificationsSettings],["approvals","Approval workflows",GitBranch,ApprovalsSettings],
  ["retention","Retention and legal holds",Archive,RetentionSettings],["audit","Audit log",ScrollText,AuditSettings],
  ["integrations","Integrations",Plug,IntegrationsSettings],["brand","Brand and experience",Palette,BrandExperience],["branding","Logo and accent (legacy)",Palette,BrandingSettings],["security","Security",Lock,SecuritySettings],
] as const;
export function LiveAdministration(){
  const s=useVardren();
  const [section,setSection]=React.useState<string>("org");
  const current=sections.find((item)=>item[0]===section)??sections[0];
  const Content=current[3];
  if(!s.can("admin"))return <RestrictedState reason="Only organisation administrators can manage these settings."/>;
  return <AdminProvider><div className="mx-auto grid max-w-[1400px] gap-6 p-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:p-6">
    <nav aria-label="Administration" className="flex gap-1 overflow-x-auto lg:grid lg:content-start lg:overflow-visible">
      <p className="hidden px-2 pb-1 text-2xs font-semibold uppercase tracking-wide text-fg-muted lg:block">Administration</p>
      {sections.map(([id,label,Icon])=><button key={id} onClick={()=>setSection(id)} aria-current={section===id?"page":undefined} className={cn("flex shrink-0 items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm",section===id?"bg-primary-subtle font-medium text-primary-subtle-foreground":"text-fg-secondary hover:bg-surface-hover")}><Icon className="size-4"/>{label}</button>)}
    </nav>
    <div className="grid min-w-0 content-start gap-5"><h1 className="text-2xl font-semibold tracking-tight">{current[1]}</h1><Content/></div>
  </div></AdminProvider>;
}
