"use client";

import {useEffect,useRef,useState,type FormEvent} from "react";
import {BellRing,ChevronRight,ChevronDown,Send,Lock,RefreshCw} from "lucide-react";
import type {MenuEntry} from "./menu-data";
import type {ChefPage} from "../../allergen-chef-model";
import styles from "./allergens.module.css";

const API="/api/suites/allergen-chef";
type Status={unlocked:boolean;recipientHash?:string|null;publicKey?:string|null;pages?:ChefPage[]};
async function call(action:string,body?:unknown){
 const r=await fetch(API+"/"+action,{cache:"no-store",...(body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
 const data=await r.json();
 if(!r.ok)throw new Error(data.error||"Chef paging is unavailable.");
 return data;
}
const message=(e:unknown)=>e instanceof Error?e.message:"Please try again.";

export function ChefPageForm({entry}:{entry:MenuEntry}){
 const [open,setOpen]=useState(false),[suite,setSuite]=useState(""),[notes,setNotes]=useState("");
 const [busy,setBusy]=useState(false),[result,setResult]=useState<"sent"|"error"|null>(null),[error,setError]=useState("");
 const request=useRef<{id:string;key:string}|null>(null),inFlight=useRef(false);
 async function send(e:FormEvent){
  e.preventDefault();if(inFlight.current)return;inFlight.current=true;setBusy(true);setResult(null);setError("");
  try{
   const key=JSON.stringify([entry.id,suite.trim(),notes.trim()]);
   if(request.current?.key!==key)request.current={id:crypto.randomUUID(),key};
   await call("page",{id:request.current.id,itemId:entry.id,suite,notes});
   setResult("sent");request.current=null;setSuite("");setNotes("");
  }catch(e){setResult("error");setError(message(e));if(/page (?:was not sent|could not be sent)/i.test(message(e)))request.current=null;}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <div className={styles.chefForm}>
  <button type="button" className={styles.chefPageButton} aria-expanded={open} onClick={()=>setOpen(v=>!v)} data-ops-tap-nav=""><BellRing size={19}/> <span>Page A Chef</span><small>Demo</small>{open?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
  {open&&<form className={styles.chefFields} onSubmit={send}>
   <label>Suite Number<input value={suite} onChange={e=>{setSuite(e.target.value);setResult(null)}} autoComplete="off" maxLength={16} required placeholder="e.g. 297" disabled={busy}/></label>
   <label>Allergen Question / Notes<textarea value={notes} onChange={e=>{setNotes(e.target.value);setResult(null)}} maxLength={300} required rows={3} placeholder="What does the chef need to confirm? No guest names." disabled={busy}/></label>
   <p className={styles.chefHelp}>Hold service until a chef confirms. For real allergy concerns, contact Culinary directly.</p>
   <button type="submit" className={styles.chefPrimary} disabled={busy||!suite.trim()||!notes.trim()}><Send size={17}/>{busy?"Sending...":"Send Demo Chef Page"}</button>
   {result==="sent"&&<p className={styles.chefSuccess} role="status">Demo page sent. Delivery or a chef response is not guaranteed.</p>}
   {result==="error"&&<p className={styles.chefError} role="alert">{error} Contact Culinary directly if needed.</p>}
  </form>}
 </div>;
}

const endpointHash=async(endpoint:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(endpoint)))).map(v=>v.toString(16).padStart(2,"0")).join("");
function applicationKey(key:string){
 const raw=atob(key.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(key.length/4)*4,"="));
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
async function registration(){
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))throw Error("Open StadiumOps from your iPhone Home Screen to enable alerts.");
 const reg=await navigator.serviceWorker.register("/suites/chef-page-sw.js",{scope:"/suites/menu-allergens"});
 for(let i=0;i<40&&!reg.active;i++)await new Promise(resolve=>setTimeout(resolve,150));
 if(!reg.active)throw Error("Alert setup is still loading. Refresh and try again.");
 return reg;
}

export function ChefDemoAlerts(){
 const [open,setOpen]=useState(false),[status,setStatus]=useState<Status|null>(null),[pin,setPin]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [device,setDevice]=useState<"unknown"|"this"|"other"|"none">("unknown"),[selected,setSelected]=useState("");
 const [browserReady,setBrowserReady]=useState(false),[browserHelp,setBrowserHelp]=useState("");
 const reg=useRef<ServiceWorkerRegistration|null>(null),sub=useRef<PushSubscription|null>(null),panel=useRef<HTMLDivElement>(null);
 async function load(){
  setError("");setStatus(null);setBusy(true);setBrowserReady(false);
  try{
   const s:Status=await call("status");setStatus(s);
   if(!s.unlocked)return;
   setDevice(s.recipientHash?"other":"none");
   try{
    reg.current=await registration();sub.current=await reg.current.pushManager.getSubscription();
    setDevice(s.recipientHash?(sub.current&&await endpointHash(sub.current.endpoint)===s.recipientHash?"this":"other"):"none");
    setBrowserReady(Boolean(s.publicKey));setBrowserHelp(s.publicKey?"":"Demo push keys are not configured.");
   }catch(e){setBrowserHelp(message(e));}
  }catch(e){setError(message(e));}
  finally{setBusy(false);}
 }
 useEffect(()=>{
  const id=new URLSearchParams(window.location.search).get("chefPage");
  if(id){setSelected(id);setOpen(true);void load();setTimeout(()=>panel.current?.scrollIntoView({block:"start",behavior:"smooth"}),100);}
 },[]);
 async function unlock(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");
  try{await call("login",{pin});setPin("");await load();}catch(e){setError(message(e));}finally{setBusy(false);}
 }
 async function enable(){
  if(!reg.current||!status?.publicKey||busy)return;
  const replace=Boolean(status.recipientHash&&device!=="this");
  if(replace&&!window.confirm("Replace the currently enrolled demo phone with this device?"))return;
  setBusy(true);setError("");setNotice("");
  try{
   if(Notification.permission==="denied")throw Error("Notifications are blocked. Enable them in your device settings.");
   const permission=await Notification.requestPermission();
   if(permission!=="granted")throw Error("Allow notifications on this phone to continue.");
   sub.current=await reg.current.pushManager.getSubscription()||await reg.current.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:applicationKey(status.publicKey)});
   const s=await call("subscribe",{subscription:sub.current.toJSON(),replace});
   setStatus(prev=>prev?{...prev,recipientHash:s.recipientHash}:prev);setDevice("this");setNotice("Demo chef alerts enabled on this phone.");
  }catch(e){setError(message(e));}finally{setBusy(false);}
 }
 async function disable(){
  if(device!=="this"&&!window.confirm("Turn off demo pages for the enrolled phone?"))return;
  setBusy(true);setError("");setNotice("");
  try{await call("unsubscribe",{});if(device==="this")await sub.current?.unsubscribe().catch(()=>false);sub.current=null;setStatus(prev=>prev?{...prev,recipientHash:null}:prev);setDevice("none");setNotice("Demo chef alerts are off.");}catch(e){setError(message(e));}finally{setBusy(false);}
 }
 async function lock(){
  setBusy(true);try{await call("logout",{});setStatus({unlocked:false});setPin("");setNotice("");setError("");}catch(e){setError(message(e));}finally{setBusy(false);}
 }
 const sorted=status?.pages?[...status.pages].sort((a,b)=>(a.id===selected?-1:b.id===selected?1:b.createdAt-a.createdAt)).slice(0,6):[];
 return <div className={styles.chefPanel} ref={panel}>
  <button type="button" className={styles.chefHeader} aria-expanded={open} onClick={()=>{setOpen(v=>!v);if(!open)void load()}} data-ops-tap-nav=""><BellRing size={19}/><strong>Demo Chef Alerts</strong><Lock size={14}/>{open?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
  {open&&<div className={styles.chefPanelBody}>
   {!status&&!busy&&<button className={styles.chefSecondary} onClick={load}>Reload</button>}
   {!status&&busy&&<p className={styles.chefHelp}>Loading...</p>}
   {status&&!status.unlocked&&<form className={styles.chefFields} onSubmit={unlock}><label>Management PIN<input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={pin} onChange={e=>setPin(e.target.value.replace(/[^0-9]/g,""))} placeholder="••••" required autoComplete="off"/></label><button className={styles.chefPrimary} disabled={busy||pin.length!==4}>Unlock Demo Alerts</button></form>}
   {status?.unlocked&&<>
    <p className={styles.chefHelp}>Demo only · One enrolled phone receives pages from all menu items.</p>
    <p className={device==="this"?styles.chefSuccess:styles.chefHelp}>{device==="this"?"Alerts enabled on this phone.":device==="other"?"Another phone is enrolled.":"No demo phone enrolled."}</p>
    {!browserReady&&browserHelp&&<p className={styles.chefHelp}>{browserHelp}</p>}
    {device!=="this"&&<button type="button" className={styles.chefPrimary} onClick={enable} disabled={busy||!browserReady}><BellRing size={17}/>{device==="other"?"Enroll This Phone Instead":"Enable Demo Chef Alerts"}</button>}
    {status.recipientHash&&<button type="button" className={styles.chefSecondary} onClick={disable} disabled={busy}>Turn Off Demo Alerts</button>}
    <div className={styles.chefHistoryHead}><strong>Recent Demo Pages</strong><button type="button" className={styles.chefSmallButton} onClick={load} disabled={busy} aria-label="Refresh pages"><RefreshCw size={17}/></button></div>
    {sorted.length===0&&<p className={styles.chefHelp}>No recent demo pages.</p>}
    {sorted.map(p=><article className={styles.chefRecord} data-selected={p.id===selected} key={p.id}><strong>Suite {p.suite}</strong><span>{p.itemName} · {p.menu}</span><p>{p.notes}</p><small>{new Date(p.createdAt).toLocaleString("en-US",{timeZone:"America/New_York",dateStyle:"short",timeStyle:"short"})} ET · {p.status==="sent"?"Sent to push service":p.status==="failed"?"Not sent":"Delivery not confirmed"}</small></article>)}
    <button type="button" className={styles.chefSecondary} onClick={lock} disabled={busy}><Lock size={15}/> Lock</button>
   </>}
   {notice&&<p className={styles.chefSuccess} role="status">{notice}</p>}
   {error&&<p className={styles.chefError} role="alert">{error}</p>}
  </div>}
 </div>;
}
