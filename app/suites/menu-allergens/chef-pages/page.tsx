"use client";

import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,BellRing,CheckCircle2,ChevronDown,ChevronRight,History,Inbox,Lock,RefreshCw,Search,X} from "lucide-react";
import type {ChefPage} from "../../../allergen-chef-model";
import styles from "../allergens.module.css";

type Status={unlocked:boolean;recipientHash?:string|null;publicKey?:string|null;pages?:ChefPage[]};
const API="/api/suites/allergen-chef",PAGE_SIZE=30,FOLLOWUP_MAX=1000;
const isComplete=(p:ChefPage)=>typeof p.completedAt==="number"&&Number.isFinite(p.completedAt);
async function call(action:string,body?:unknown){
 const r=await fetch(API+"/"+action,{cache:"no-store",...(body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
 const data=await r.json();
 if(!r.ok)throw Object.assign(new Error(data.error||"Chef pages are unavailable."),{status:r.status});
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
 const [tab,setTab]=useState<"active"|"history">("active"),[drafts,setDrafts]=useState<Record<string,string>>({}),[completing,setCompleting]=useState(""),[completionNotice,setCompletionNotice]=useState("");
 const [completionError,setCompletionError]=useState(""),[completionErrorId,setCompletionErrorId]=useState("");
 const [busy,setBusy]=useState(false),[deviceBusy,setDeviceBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [device,setDevice]=useState<"unknown"|"this"|"other"|"none">("unknown"),[selected,setSelected]=useState(""),[alertsOpen,setAlertsOpen]=useState(false);
 const [browserReady,setBrowserReady]=useState(false),[browserHelp,setBrowserHelp]=useState("");
 const reg=useRef<ServiceWorkerRegistration|null>(null),sub=useRef<PushSubscription|null>(null),loading=useRef(false),authBusy=useRef(false),completionBusy=useRef(false),lastLoad=useRef(0),pendingSelection=useRef(""),lastSelection=useRef("");
 async function load(quiet=false){
  if(loading.current||completionBusy.current)return;
  loading.current=true;setBusy(true);if(!quiet)setError("");
  try{
   const s:Status=await call("status");setStatus(s);setError("");lastLoad.current=Date.now();
   if(!s.unlocked){setPin("");setDevice("unknown");setAlertsOpen(false);}
   else if(pendingSelection.current){
    const page=s.pages?.find(p=>p.id===pendingSelection.current);
    if(page){setTab(isComplete(page)?"history":"active");setQuery("");setLimit(PAGE_SIZE);}
    pendingSelection.current="";
   }
  }catch(e){setError(message(e));}
  finally{loading.current=false;setBusy(false);}
 }
 useEffect(()=>{
  function focusPage(){
   const id=new URLSearchParams(window.location.search).get("chefPage");
   if(id&&id!==lastSelection.current){
    lastSelection.current=id;pendingSelection.current=id;setSelected(id);
   }
   if(!authBusy.current&&!completionBusy.current&&(pendingSelection.current||Date.now()-lastLoad.current>1500))void load(true);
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
  authBusy.current=true;setBusy(true);try{await call("logout",{});setStatus({unlocked:false});setPin("");setNotice("");setError("");setQuery("");setDrafts({});setCompletionNotice("");setCompletionError("");setCompletionErrorId("");}catch(e){setError(message(e));}finally{authBusy.current=false;setBusy(false);}
 }
 function clearSelection(){
  setSelected("");pendingSelection.current="";
  const url=new URL(window.location.href);
  if(url.searchParams.has("chefPage")){url.searchParams.delete("chefPage");window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}
  lastSelection.current="";
 }
 function changeTab(next:"active"|"history"){
  setTab(next);setQuery("");setLimit(PAGE_SIZE);clearSelection();setCompletionNotice("");setCompletionError("");
 }
 async function complete(page:ChefPage){
  if(completionBusy.current||loading.current||authBusy.current||isComplete(page))return;
  completionBusy.current=true;setCompleting(page.id);setCompletionError("");setCompletionErrorId("");setCompletionNotice("");
  try{
   const result:{ok:boolean;page:ChefPage}=await call("complete",{id:page.id,chefNotes:drafts[page.id]||""});
   if(!result.ok||result.page?.id!==page.id||!isComplete(result.page))throw Error("Completion could not be confirmed. Refresh and try again.");
   setStatus(prev=>prev?.unlocked?{...prev,pages:(prev.pages||[]).map(p=>p.id===page.id?result.page:p)}:prev);
   setDrafts(prev=>{const next={...prev};delete next[page.id];return next;});
   if(selected===page.id)clearSelection();
   setCompletionNotice("Suite "+page.suite+" marked complete and saved to History.");
   // Remove only the matching notification on this device, if still present.
   try{const notifications=await reg.current?.getNotifications({tag:"allergen-chef-"+page.id});notifications?.forEach(notification=>notification.close());}catch{}
  }catch(e){
   if((e as {status?:number})?.status===401){setStatus({unlocked:false});setPin("");setError("Unlock Chef Pages again to save your completion. Your typed notes are still on this screen.");}
   else{setCompletionError(message(e));setCompletionErrorId(page.id);}
  }
  finally{completionBusy.current=false;setCompleting("");}
 }
 const pages=status?.pages||[];
 const active=pages.filter(p=>!isComplete(p)),history=pages.filter(isComplete);
 const visible=tab==="active"?active:history;
 const matching=visible.filter(p=>!query.trim()||[p.suite,p.itemName,p.notes,p.chefNotes||"",p.menu,formatDate(p.createdAt),p.completedAt?formatDate(p.completedAt):""].some(v=>v.toLowerCase().includes(query.trim().toLowerCase())));
 const sorted=[...matching].sort((a,b)=>a.id===selected?-1:b.id===selected?1:tab==="history"?(b.completedAt||0)-(a.completedAt||0):b.createdAt-a.createdAt);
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
    <div className={styles.chefQueueTabs} role="group" aria-label="Chef Page Status">
     <button type="button" aria-pressed={tab==="active"} onClick={()=>changeTab("active")} disabled={!!completing}><Inbox size={19}/> Active <span>{active.length}</span></button>
     <button type="button" aria-pressed={tab==="history"} onClick={()=>changeTab("history")} disabled={!!completing}><History size={19}/> History <span>{history.length}</span></button>
    </div>
    <div className={styles.inboxToolbar}><div><strong>{visible.length}</strong><span> {tab==="active"?"Active":"Completed"} {visible.length===1?"Page":"Pages"}</span></div><button className={styles.chefSecondary} onClick={()=>load()} disabled={busy||!!completing} aria-label="Refresh Chef Pages"><RefreshCw size={17}/>{busy?"Refreshing...":"Refresh"}</button></div>
    {completionNotice&&<p className={styles.chefSuccess} role="status">{completionNotice}</p>}
    {completionError&&!visible.some(p=>p.id===completionErrorId)&&<p className={styles.chefError} role="alert">{completionError}</p>}
    <div className={styles.searchBox}><Search size={21}/><input aria-label="Search Chef Pages" type="search" placeholder="Search suite, food item or notes..." value={query} onChange={e=>{setQuery(e.target.value);setLimit(PAGE_SIZE)}}/>{query&&<button onClick={()=>{setQuery("");setLimit(PAGE_SIZE)}} aria-label="Clear search"><X size={18}/></button>}</div>
    {selectedMissing&&<p className={styles.chefHelp}>This notification’s page is no longer in the saved history.</p>}
    <div className={styles.inboxList}>
     {sorted.length===0&&<div className={styles.empty}>{tab==="history"?<History size={28}/>:<Inbox size={28}/>}<strong>{query?"No Matching Pages":tab==="history"?"No Completed Pages Yet":"No Active Chef Pages"}</strong><p>{query?"Try a different search.":tab==="history"?"Completed requests and chef notes will appear here.":"New requests from Suite Menu Allergens will appear here."}</p></div>}
     {sorted.slice(0,limit).map(p=><article className={styles.chefRecord} data-selected={p.id===selected} data-completed={isComplete(p)} key={p.id}>
      <div className={styles.inboxRecordHead}><strong>Suite {p.suite}</strong><span className={styles.inboxStatus} data-status={isComplete(p)?"complete":p.status==="failed"?"failed":"open"}>{isComplete(p)?<><CheckCircle2 size={13}/> Complete</>:p.status==="failed"?"Push Failed":"Active"}</span></div>
      <h2>{p.itemName}</h2><span className={styles.inboxMenu}>{p.menu} Menu</span>
      <div className={styles.inboxNotes}><small>Allergen Question / Notes</small><p>{p.notes}</p></div>
      <small>Requested: {formatDate(p.createdAt)}{!isComplete(p)&&p.status==="pending"?" · Push delivery not confirmed":""}</small>
      {isComplete(p)?<div className={styles.chefCompletedDetails}>
       <small>Chef Follow-Up Notes</small><p>{p.chefNotes||"No notes entered."}</p>
       <div className={styles.chefCompletedTime}><CheckCircle2 size={17}/><div><strong>Completed</strong><span>{formatDate(p.completedAt!)}</span></div></div>
      </div>:<div className={styles.chefFollowup}>
       <label htmlFor={"chef-notes-"+p.id}>Chef Follow-Up Notes <small>(Optional)</small></label>
       <textarea id={"chef-notes-"+p.id} rows={3} maxLength={FOLLOWUP_MAX} value={drafts[p.id]||""} onChange={e=>setDrafts(prev=>({...prev,[p.id]:e.target.value}))} placeholder="What was discussed? What action was taken? No guest names." disabled={!!completing}/>
       <button type="button" className={styles.chefCompleteButton} disabled={busy||!!completing||deviceBusy} onClick={()=>complete(p)}><CheckCircle2 size={20}/>{completing===p.id?"Saving...":"Mark Complete"}</button>
       {completionError&&completionErrorId===p.id&&<p className={styles.chefError} role="alert">{completionError}</p>}
      </div>}
     </article>)}
     {sorted.length>limit&&<button className={styles.chefSecondary} onClick={()=>setLimit(v=>v+PAGE_SIZE)}>Show More ({sorted.length-limit} Remaining)</button>}
     {pages.length>=1000&&<p className={styles.chefHelp}>1,000 saved pages. Active requests are retained before older completions.</p>}
    </div>
    <div className={styles.chefPanel}>
     <button type="button" className={styles.chefHeader} aria-expanded={alertsOpen} onClick={()=>setAlertsOpen(v=>!v)}><BellRing size={19}/><strong>Demo Chef Alerts</strong>{device==="this"&&<span className={styles.inboxStatus} data-status="sent">On</span>}{alertsOpen?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
     {alertsOpen&&<div className={styles.chefPanelBody}>
      <p className={styles.chefHelp}>Demo Only · One enrolled phone receives pages from all menu items.</p>
      <p className={device==="this"?styles.chefSuccess:styles.chefHelp}>{device==="this"?"Alerts enabled on this phone.":device==="other"?"Another phone is enrolled.":device==="unknown"?"Checking device...":"No demo phone enrolled."}</p>
      {!browserReady&&browserHelp&&<p className={styles.chefHelp}>{browserHelp}</p>}
      {device!=="this"&&<button className={styles.chefPrimary} onClick={enable} disabled={deviceBusy||!!completing||!browserReady}><BellRing size={17}/>{device==="other"?"Enroll This Phone Instead":"Enable Demo Chef Alerts"}</button>}
      {status.recipientHash&&<button className={styles.chefSecondary} onClick={disable} disabled={deviceBusy||!!completing}>Turn Off Demo Alerts</button>}
      {notice&&<p className={styles.chefSuccess} role="status">{notice}</p>}
     </div>}
    </div>
    <button className={styles.chefSecondary+" "+styles.inboxLock} onClick={lock} disabled={busy||deviceBusy||!!completing}><Lock size={16}/> Lock Chef Pages</button>
   </>}
   {error&&<p className={styles.chefError+" "+styles.inboxError} role="alert">{error}</p>}
  </div>
 </main>;
}
