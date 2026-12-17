"use client";
import * as React from "react";
import { Input,Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { AccountSecurity } from "../../account-security";
import { Card,useAdministration,useAdminResource,performAdmin } from "./provider";
import { toast } from "@/components/ui/toast";
import { services } from "@/services";

export function BrandingSettings(){
  const {snapshot,update}=useAdministration(),branding=snapshot.settings.branding;
  return <div className="grid gap-4 xl:grid-cols-2">
    <Card title="Organisation branding">
      <Field label="Organisation logo" hint="PNG, up to 250 KB"><Input type="file" accept="image/png" onChange={async(event)=>{
        const file=event.target.files?.[0];if(!file)return;
        if(file.type!=="image/png"||file.size>250*1024){toast({tone:"warning",title:"Choose a PNG smaller than 250 KB"});return;}
        const reader=new FileReader();reader.onload=()=>update((value)=>({...value,branding:{...value.branding,logo:String(reader.result)}}));reader.readAsDataURL(file);
      }}/></Field>
      {branding.logo&&<Button size="sm" variant="secondary" onClick={()=>update((value)=>({...value,branding:{...value.branding,logo:""}}))}>Remove logo</Button>}
      <Field label="Accent colour"><Input type="color" value={branding.accent} onChange={(event)=>update((value)=>({...value,branding:{...value.branding,accent:event.target.value}}))}/></Field>
      <label className="flex items-center justify-between gap-3 text-sm">Show organisation name on mobile header<Switch checked={branding.showOrganizationName} onCheckedChange={(enabled)=>update((value)=>({...value,branding:{...value.branding,showOrganizationName:enabled}}))}/></label>
    </Card>
    <Card title="Preview"><div className="rounded-lg border border-border p-4"><div className="flex items-center gap-3 border-b pb-3" style={{borderColor:branding.accent}}>{branding.logo&&<img src={branding.logo} alt="Organisation logo" className="max-h-12 max-w-32 object-contain"/>}<span className="font-semibold">{snapshot.organization.name}</span></div><p className="mt-4 text-sm text-fg-secondary">Powered by Vardren</p><span className="mt-3 inline-block rounded-md px-3 py-2 text-sm text-white" style={{backgroundColor:branding.accent}}>Organisation accent</span></div></Card>
  </div>;
}

const integrations=[["entra","Microsoft Entra ID"],["cctv","CCTV / VMS"],["bwv","Body-worn video docking"],["rostering","HR and rostering"],["police","Police disclosure"],["webhooks","Webhooks and API"]] as const;
export function IntegrationsSettings(){
  const {snapshot,update}=useAdministration(),configured=useAdminResource<string>("admin.integrationSecrets");
  const [secrets,setSecrets]=React.useState<Record<string,string>>({});
  const [rosterDate,setRosterDate]=React.useState("");
  const [roster,setRoster]=React.useState<{id:number;start:number;end:number;employee:number|null;unit:number|null}[] | null>(null);
  const [rosterBusy,setRosterBusy]=React.useState(false);
  return <>
    <p className="text-sm text-fg-secondary">Connection details and credentials can be stored here. Deputy rostering can be previewed after configuration. Other connections need an adapter before external delivery or import runs.</p>
    <div className="grid gap-4 xl:grid-cols-2">{integrations.map(([id,label])=>{
      const item=snapshot.settings.integrations[id]??{enabled:false,endpoint:"",notes:""};
      return <Card key={id} title={label} action={<Badge tone={configured.items.includes(id)?"info":"neutral"}>{configured.items.includes(id)?"Credential stored":"No credential"}</Badge>}>
        <label className="flex items-center justify-between text-sm">Enable configuration<Switch checked={item.enabled} onCheckedChange={(enabled)=>update((value)=>({...value,integrations:{...value.integrations,[id]:{...item,enabled}}}))}/></label>
        <Field label="HTTPS endpoint"><Input type="url" value={item.endpoint} onChange={(event)=>update((value)=>({...value,integrations:{...value.integrations,[id]:{...item,endpoint:event.target.value}}}))}/></Field>
        <Field label="Configuration notes"><Textarea value={item.notes} onChange={(event)=>update((value)=>({...value,integrations:{...value.integrations,[id]:{...item,notes:event.target.value}}}))}/></Field>
        <Field label="Replace credential" hint="Stored encrypted on this server. Existing values are never returned."><Input type="password" autoComplete="new-password" value={secrets[id]??""} onChange={(event)=>setSecrets((value)=>({...value,[id]:event.target.value}))}/></Field>
        {id === "rostering" && <><p className="text-xs text-fg-muted">Deputy: save its installation URL and an access token, then preview shifts for a date. This preview does not import or modify shifts.</p><Field label="Roster date"><Input type="date" value={rosterDate} onChange={(event)=>setRosterDate(event.target.value)}/></Field><Button size="sm" variant="secondary" loading={rosterBusy} disabled={!rosterDate} onClick={async()=>{setRosterBusy(true);try{const shifts=await services.admin.action<typeof roster>("admin.previewDeputyRoster",{date:rosterDate});setRoster(shifts);toast({title:"Deputy roster loaded"});}catch(error){toast({tone:"critical",title:"Roster unavailable",description:error instanceof Error?error.message:"Retry."});}finally{setRosterBusy(false);}}}>Preview Deputy roster</Button>{roster && <div className="max-h-48 overflow-y-auto text-xs">{roster.length?roster.map((shift)=><p key={shift.id} className="border-b border-border py-1">Shift {shift.id} · {new Date(shift.start*1000).toLocaleString("en-GB")} · employee {shift.employee ?? "unassigned"}</p>):<p>No shifts found for this date.</p>}</div>}</>}
        <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={!secrets[id]} onClick={()=>performAdmin("admin.saveIntegrationSecret",{integration:id,secret:secrets[id]},()=>{setSecrets((value)=>({...value,[id]:""}));configured.reload();},"Credential stored")}>Store credential</Button><Button size="sm" variant="ghost" disabled={!configured.items.includes(id)} onClick={()=>performAdmin("admin.saveIntegrationSecret",{integration:id,secret:""},configured.reload,"Credential removed")}>Remove credential</Button></div>
      </Card>;
    })}</div>
  </>;
}

export function SecuritySettings(){
  const {snapshot,update}=useAdministration(),security=snapshot.settings.security;
  return <div className="grid gap-4 xl:grid-cols-2">
    <Card title="Organisation session policy">
      <p className="text-sm">Authenticator verification is required for everyone in every company. It cannot be switched off.</p>
      <Field label="Maximum session lifetime (hours)" hint="1–8 hours"><Input type="number" min={1} max={8} value={security.sessionHours} onChange={(event)=>update((value)=>({...value,security:{...value.security,sessionHours:Number(event.target.value)}}))}/></Field>
      <Field label="Idle timeout (minutes)" hint="5–480 minutes"><Input type="number" min={5} max={480} value={security.idleMinutes} onChange={(event)=>update((value)=>({...value,security:{...value.security,idleMinutes:Number(event.target.value)}}))}/></Field>
      <p className="text-xs text-fg-muted">Enable your own authenticator before making it mandatory. Password hashing, 12-character minimums, secure cookies, origin checks and encrypted offline storage remain enforced.</p>
    </Card>
    <AccountSecurity/>
  </div>;
}

export function AuditSettings(){
  type Entry={id:string;occurred_at:string;actor_id:string|null;action:string;record_type:string;record_id:string;reason:string|null};
  const [query,setQuery]=React.useState("");
  const [items,setItems]=React.useState<Entry[]>([]);
  const [error,setError]=React.useState("");
  const [version,reload]=React.useReducer((n:number)=>n+1,0);
  React.useEffect(()=>{let active=true;const timer=setTimeout(()=>{void services.admin.action<Entry[]>("admin.audit",{query,limit:1000}).then((value)=>{if(active){setItems(value);setError("");}}).catch((cause)=>{if(active)setError(cause instanceof Error?cause.message:"Audit log could not load.");});},200);return()=>{active=false;clearTimeout(timer);};},[query,version]);
  return <>
    <div className="flex flex-wrap gap-2"><Input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search recent audit events" className="max-w-sm"/><Button variant="secondary" onClick={reload}>Refresh</Button><Button variant="secondary" onClick={()=>{
      const cell=(value:unknown)=>{let text=String(value??"");if(/^[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
      const rows=[["Time","Actor","Action","Type","Reference","Reason"],...items.map((item)=>[item.occurred_at,item.actor_id??"System or external recipient",item.action,item.record_type,item.record_id,item.reason??""])];
      const url=URL.createObjectURL(new Blob([rows.map((row)=>row.map(cell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
      const link=document.createElement("a");link.href=url;link.download="vardren-audit.csv";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }}>Export CSV</Button></div>
    {error&&<p role="alert" className="text-sm text-critical-text">{error}</p>}
    <DataTable rows={items} pageSize={20} columns={[{key:"time",header:"Time",cell:(item)=>new Date(item.occurred_at).toLocaleString("en-GB")},{key:"actor",header:"Actor",cell:(item)=><span className="font-mono text-xs">{item.actor_id??"System / external"}</span>},{key:"action",header:"Action",cell:(item)=>item.action},{key:"reference",header:"Record",cell:(item)=>item.record_id},{key:"reason",header:"Reason",cell:(item)=>item.reason??"—"}]}/>
    <p className="text-xs text-fg-muted">Showing up to 1,000 recent organisation events. Audit records are append-only.</p>
  </>;
}
