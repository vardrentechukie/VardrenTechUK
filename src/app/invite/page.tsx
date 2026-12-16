"use client";
import * as React from "react";
import {authClient} from "@/lib/local-auth/client";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Field} from "@/components/ui/field";
import {Wordmark} from "@/components/brand/wordmark";
export default function InvitationPage(){
 const [invite,setInvite]=React.useState<{organization:string;email:string;role:string}|null>(null);
 const [error,setError]=React.useState(""),[busy,setBusy]=React.useState(false),[create,setCreate]=React.useState(false),[name,setName]=React.useState(""),[password,setPassword]=React.useState(""),[mfa,setMfa]=React.useState(false),[code,setCode]=React.useState("");
 const token=React.useRef("");
 async function request(action:string){const response=await fetch("/api/invitations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,token:token.current})});const body=await response.json();if(!response.ok)throw new Error(body.error);return body.result;}
 React.useEffect(()=>{token.current=window.location.hash.slice(1);void request("view").then(setInvite).catch((error)=>setError(error.message));},[]);
 async function accept(){setBusy(true);setError("");try{
   if(mfa){const result=await authClient.twoFactor.verifyTotp({code});if(result.error)throw new Error(result.error.message??"Invalid verification code.");}
   else {const result=create?await authClient.signUp.email({email:invite!.email,password,name}):await authClient.signIn.email({email:invite!.email,password});if(result.error)throw new Error(result.error.message??"Sign-in failed.");if(result.data&&"twoFactorRedirect" in result.data&&result.data.twoFactorRedirect){setMfa(true);return;}}
   const organizationId=await request("accept");sessionStorage.setItem("vardren.selected-organization",organizationId);window.location.replace("/prototype");
 }catch(error){setError(error instanceof Error?error.message:"Please retry.");}finally{setBusy(false);}}
 return <main className="auth-shell grid min-h-dvh place-items-center p-4 sm:p-6"><section className="grid w-full max-w-md gap-5 rounded-[1.25rem] border border-border bg-surface/95 p-6 shadow-[0_24px_70px_-28px_rgb(24_24_39_/_0.35)] sm:p-8"><Wordmark height={30} priority /><div className="grid gap-2"><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">Private invitation</p><h1 className="text-2xl font-semibold tracking-tight">Join {invite?.organization??"Vardren"}</h1></div>{error&&<p role="alert" className="rounded-lg bg-critical-subtle p-3 text-sm text-critical-text">{error}</p>}{invite&&<><p className="text-sm leading-6 text-fg-secondary">Invitation for {invite.email} · {invite.role}</p>{mfa?<Field label="Authenticator code"><Input inputMode="numeric" maxLength={6} value={code} onChange={(event)=>setCode(event.target.value)}/></Field>:<>{create&&<Field label="Full name"><Input autoComplete="name" value={name} onChange={(event)=>setName(event.target.value)}/></Field>}<Field label="Password" hint={create?"At least 12 characters":"Your existing Vardren password"}><Input type="password" autoComplete={create?"new-password":"current-password"} value={password} onChange={(event)=>setPassword(event.target.value)}/></Field><button className="text-left text-sm font-medium text-link hover:underline" onClick={()=>setCreate(!create)}>{create?"Use an existing account":"Create an account"}</button></>}<Button size="lg" block loading={busy} disabled={mfa?code.length!==6:!password||(create&&(password.length<12||!name.trim()))} onClick={accept}>Accept invitation</Button></>}</section></main>;
}
