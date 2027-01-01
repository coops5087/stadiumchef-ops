"use client";

import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,BellRing,ChevronDown,ChevronRight,Inbox,Lock,RefreshCw,Search,X} from "lucide-react";
import type {ChefPage} from "../../../allergen-chef-model";
import styles from "../allergens.module.css";

type Status={unlocked:boolean;recipientHash?:string|null;publicKey?:string|null;pages?:ChefPage[]};
const API="/api/suites/allergen-chef",PAGE_SIZE=30;
async function call(action:string,body?:unknown){
 const r=await fetch(API+"/"+action,{cache:"no-store",...(body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
 const data=await r.json();
 if(!r.ok)throw new Error(data.error||"Chef pages are unavailable.");
 return data;
}
const message=(e:unknown)=>e instanceof Error?e.message:"Please try again.";
const endpointHash=async(endpoint:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(endpoint)))).map(v=>v.toString(16).padStart(2,"0")).join("");
function applicationKey(key:string){
 const raw=atob(key.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(key.length/4)*4,"="));
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
async function registration(){
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))throw Error("Open StadiumOps from your iPhone Home Screen to enable alerts.");
 // Keep the original scope and script path so enrolled devices stay enrolled.
 const reg=await navigator.serviceWorker.register("/suites/chef-page-sw.js",{scope:"/suites/menu-allergens"});
 void reg.update().catch(()=>{});
 for(let i=0;i<40&&!reg.active;i++)await new Promise(resolve=>setTimeout(resolve,150));
 if(!reg.active)throw Error("Alert setup is still loading. Refresh and try again.");
 return reg;
}
const formatDate=(date:number)=>new Date(date).toLocaleString("en-US",{timeZone:"America/New_York",dateStyle:"medium",timeStyle:"short"})+" ET";

export default function ChefPages(){
 const [status,setStatus]=useState<Status|null>(null),[pin,setPin]=useState(""),[query,setQuery]=useState(""),[limit,setLimit]=useState(PAGE_SIZE);
 const [busy,setBusy]=useState(false),[deviceBusy,setDeviceBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [device,setDevice]=useState<"unknown"|"this"|"other"|"none">("unknown"),[selected,setSelected]=useState(""),[alertsOpen,setAlertsOpen]=useState(false);
 const [browserReady,setBrowserReady]=useState(false),[browserHelp,setBrowserHelp]=useState("");
 const reg=useRef<ServiceWorkerRegistration|null>(null),sub=useRef<PushSubscription|null>(null),loading=useRef(false),authBusy=useRef(false),lastLoad=useRef(0);
 async function load(quiet=false){
  if(loading.current)return;
  loading.current=true;setBusy(true);if(!quiet)setError("");
  try{
   const s:Status=await call("status");setStatus(s);setError("");lastLoad.current=Date.now();
   if(!s.unlocked){setPin("");setDevice("unknown");setAlertsOpen(false);}
  }catch(e){setError(message(e));}
  finally{loading.current=false;setBusy(false);}
 }
 useEffect(()=>{
  function focusPage(){
   const id=new URLSearchParams(window.location.search).get("chefPage");
   if(id)setSelected(id);
   if(!authBusy.current&&Date.now()-lastLoad.current>1500)void load(true);
  }
  focusPage();
  function visible(){if(document.visibilityState==="visible")focusPage();}
  window.addEventListener("focus",focusPage);
  document.addEventListener("visibilitychange",visible);
  return ()=>{window.removeEventListener("focus",focusPage);document.removeEventListener("visibilitychange",visible);};
 },[]);
 // Preparing notifications is separate from loading the inbox; it never blocks the page list.
 useEffect(()=>{
  if(!status?.unlocked)return;
  let cancelled=false;setDevice(status.recipientHash?"unknown":"none");setBrowserReady(false);setBrowserHelp("");
  void (async()=>{
   try{
    const next=await registration();const current=await next.pushManager.getSubscription();
    const hash=current?await endpointHash(current.endpoint):null;
    if(cancelled)return;
    reg.current=next;sub.current=current;setDevice(status.recipientHash?(hash===status.recipientHash?"this":"other"):"none");
    setBrowserReady(Boolean(status.publicKey));setBrowserHelp(status.publicKey?"":"Demo push keys are not configured.");
   }catch(e){if(!cancelled){setBrowserHelp(message(e));setDevice(status.recipientHash?"other":"none");}}
  })();
  return ()=>{cancelled=true;};
 },[status?.unlocked,status?.recipientHash,status?.publicKey]);
 async function unlock(e:FormEvent){
  e.preventDefault();authBusy.current=true;setBusy(true);setError("");
  try{await call("login",{pin});setPin("");await load();}catch(e){setError(message(e));}finally{authBusy.current=false;setBusy(false);}
 }
 async function enable(){
  if(!reg.current||!status?.publicKey||deviceBusy)return;
  const replace=Boolean(status.recipientHash&&device!=="this");
  if(replace&&!window.confirm("Replace the currently enrolled demo phone with this device?"))return;
  setDeviceBusy(true);setError("");setNotice("");
  try{
   if(Notification.permission==="denied")throw Error("Notifications are blocked. Enable them in your device settings.");
   if(await Notification.requestPermission()!=="granted")throw Error("Allow notifications on this phone to continue.");
   sub.current=await reg.current.pushManager.getSubscription()||await reg.current.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:applicationKey(status.publicKey)});
   const next=await call("subscribe",{subscription:sub.current.toJSON(),replace});
   setStatus(prev=>prev?{...prev,recipientHash:next.recipientHash}:prev);setDevice("this");setNotice("Demo chef alerts enabled on this phone.");
  }catch(e){setError(message(e));}finally{setDeviceBusy(false);}
 }
 async function disable(){
  if(device!=="this"&&!window.confirm("Turn off demo pages for the enrolled phone?"))return;
  setDeviceBusy(true);setError("");setNotice("");
  try{await call("unsubscribe",{});if(device==="this")await sub.current?.unsubscribe().catch(()=>false);sub.current=null;setStatus(prev=>prev?{...prev,recipientHash:null}:prev);setDevice("none");setNotice("Demo chef alerts are off.");}catch(e){setError(message(e));}finally{setDeviceBusy(false);}
 }
 async function lock(){
  authBusy.current=true;setBusy(true);try{await call("logout",{});setStatus({unlocked:false});setPin("");setNotice("");setError("");setQuery("");}catch(e){setError(message(e));}finally{authBusy.current=false;setBusy(false);}
 }
 const pages=status?.pages||[];
 const matching=pages.filter(p=>!query.trim()||[p.suite,p.itemName,p.notes,p.menu,formatDate(p.createdAt)].some(v=>v.toLowerCase().includes(query.trim().toLowerCase())));
 const sorted=[...matching].sort((a,b)=>a.id===selected?-1:b.id===selected?1:b.createdAt-a.createdAt);
 const selectedMissing=selected&&!pages.some(p=>p.id===selected);
 return <main className={styles.shell}>
  <header className={styles.brand}><a href="/" aria-label="StadiumOps Dashboard">STADIUM <span>OPS</span></a></header>
  <div className={styles.content}>
   <a className={styles.back} href="/suites/menu-allergens"><ArrowLeft size={18}/> Back To Suite Menu Allergens</a>
   <div className={styles.heading}><span className={styles.headingIcon}><Inbox size={29}/></span><div><h1>Chef Pages</h1><p>Allergen Requests · Demo Inbox</p></div></div>
   {!status&&busy&&<p className={styles.chefHelp} role="status">Loading Chef Pages...</p>}
   {!status&&!busy&&<button className={styles.chefSecondary} onClick={()=>load()}>Reload</button>}
   {status&&!status.unlocked&&<div className={styles.chefPanel}><div className={styles.chefPanelBody}>
    <strong><Lock size={16}/> Management Access</strong>
    <form className={styles.chefFields} onSubmit={unlock}><label>Management PIN<input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={pin} onChange={e=>setPin(e.target.value.replace(/[^0-9]/g,""))} placeholder="••••" required autoComplete="off"/></label><button className={styles.chefPrimary} disabled={busy||pin.length!==4}>Unlock Chef Pages</button></form>
   </div></div>}
   {status?.unlocked&&<>
    <div className={styles.inboxToolbar}><div><strong>{pages.length}</strong><span> {pages.length===1?"Page":"Pages"}</span></div><button className={styles.chefSecondary} onClick={()=>load()} disabled={busy} aria-label="Refresh Chef Pages"><RefreshCw size={17}/>{busy?"Refreshing...":"Refresh"}</button></div>
    <div className={styles.searchBox}><Search size={21}/><input aria-label="Search Chef Pages" type="search" placeholder="Search suite, food item or notes..." value={query} onChange={e=>{setQuery(e.target.value);setLimit(PAGE_SIZE)}}/>{query&&<button onClick={()=>{setQuery("");setLimit(PAGE_SIZE)}} aria-label="Clear search"><X size={18}/></button>}</div>
    {selectedMissing&&<p className={styles.chefHelp}>This notification’s page is no longer in the saved history.</p>}
    <div className={styles.inboxList}>
     {sorted.length===0&&<div className={styles.empty}><Inbox size={28}/><strong>{query?"No Matching Pages":"No Chef Pages Yet"}</strong><p>{query?"Try a different search.":"Pages from Suite Menu Allergens will appear here."}</p></div>}
     {sorted.slice(0,limit).map(p=><article className={styles.chefRecord} data-selected={p.id===selected} key={p.id}>
      <div className={styles.inboxRecordHead}><strong>Suite {p.suite}</strong><span className={styles.inboxStatus} data-status={p.status}>{p.status==="sent"?"Sent":p.status==="failed"?"Not Sent":"Pending"}</span></div>
      <h2>{p.itemName}</h2><span className={styles.inboxMenu}>{p.menu} Menu</span>
      <div className={styles.inboxNotes}><small>Allergen Question / Notes</small><p>{p.notes}</p></div>
      <small>{formatDate(p.createdAt)}{p.status==="sent"?" · Push service accepted":p.status==="pending"?" · Delivery not confirmed":""}</small>
     </article>)}
     {sorted.length>limit&&<button className={styles.chefSecondary} onClick={()=>setLimit(v=>v+PAGE_SIZE)}>Show More ({sorted.length-limit} Remaining)</button>}
     {pages.length>=1000&&<p className={styles.chefHelp}>Showing the most recent 1,000 saved demo pages.</p>}
    </div>
    <div className={styles.chefPanel}>
     <button type="button" className={styles.chefHeader} aria-expanded={alertsOpen} onClick={()=>setAlertsOpen(v=>!v)}><BellRing size={19}/><strong>Demo Chef Alerts</strong>{device==="this"&&<span className={styles.inboxStatus} data-status="sent">On</span>}{alertsOpen?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
     {alertsOpen&&<div className={styles.chefPanelBody}>
      <p className={styles.chefHelp}>Demo Only · One enrolled phone receives pages from all menu items.</p>
      <p className={device==="this"?styles.chefSuccess:styles.chefHelp}>{device==="this"?"Alerts enabled on this phone.":device==="other"?"Another phone is enrolled.":device==="unknown"?"Checking device...":"No demo phone enrolled."}</p>
      {!browserReady&&browserHelp&&<p className={styles.chefHelp}>{browserHelp}</p>}
      {device!=="this"&&<button className={styles.chefPrimary} onClick={enable} disabled={deviceBusy||!browserReady}><BellRing size={17}/>{device==="other"?"Enroll This Phone Instead":"Enable Demo Chef Alerts"}</button>}
      {status.recipientHash&&<button className={styles.chefSecondary} onClick={disable} disabled={deviceBusy}>Turn Off Demo Alerts</button>}
      {notice&&<p className={styles.chefSuccess} role="status">{notice}</p>}
     </div>}
    </div>
    <button className={styles.chefSecondary+" "+styles.inboxLock} onClick={lock} disabled={busy||deviceBusy}><Lock size={16}/> Lock Chef Pages</button>
   </>}
   {error&&<p className={styles.chefError+" "+styles.inboxError} role="alert">{error}</p>}
  </div>
 </main>;
}
