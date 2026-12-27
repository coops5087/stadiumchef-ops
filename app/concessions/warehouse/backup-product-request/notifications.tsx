"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {Bell,BellOff,CheckCircle2} from "lucide-react";
import {BACKUP_API} from "../../../backup-product-types";
import styles from "./tracker.module.css";

type Mode="loading"|"install"|"unsupported"|"blocked"|"ready"|"registered"|"error";
async function api(action:string,body?:unknown){
  const res=await fetch(BACKUP_API+"/push/"+action,body===undefined?{cache:"no-store"}:
    {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||"Notification connection failed.");
  return data;
}
function fromBase64(value:string){
  const padded=value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4);
  return Uint8Array.from(atob(padded),char=>char.charCodeAt(0));
}
async function waitActive(reg:ServiceWorkerRegistration){
  // navigator.serviceWorker.ready can resolve to the existing Suites/root worker.
  // Wait for the actual warehouse registration instead.
  const until=Date.now()+12000;
  while(!reg.active||reg.active.state!=="activated"){
    if(Date.now()>until)throw new Error("Notification setup timed out. Try again.");
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  return reg;
}
export default function BackupNotifications(){
  const [mode,setMode]=useState<Mode>("loading"),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const reg=useRef<ServiceWorkerRegistration|null>(null),key=useRef<Uint8Array<ArrayBuffer>|null>(null),sub=useRef<PushSubscription|null>(null),setupBusy=useRef(false),alive=useRef(true);
  const setup=useCallback(async()=>{
    if(setupBusy.current)return;
    setupBusy.current=true;setMode("loading");setNotice("");
    try{
      const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1);
      const standalone=(navigator as Navigator & {standalone?:boolean}).standalone===true||matchMedia("(display-mode: standalone)").matches;
      if(ios&&!standalone){setMode("install");return;}
      if(!window.isSecureContext||!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){setMode("unsupported");return;}
      if(Notification.permission==="denied"){setMode("blocked");return;}
      const [config,registration]=await Promise.all([api("config"),navigator.serviceWorker.register("/concessions/warehouse/backup-product-sw.js",{scope:"/concessions/warehouse/"})]);
      if(!alive.current)return;
      reg.current=await waitActive(registration);key.current=fromBase64(config.publicKey);
      sub.current=await reg.current.pushManager.getSubscription();
      if(!alive.current)return;
      if(sub.current&&Notification.permission==="granted"){
        await api("subscribe",sub.current.toJSON());
        if(alive.current)setMode("registered");
      }else setMode("ready");
    }catch(error){if(alive.current){setMode("error");setNotice(error instanceof Error?error.message:"Could not prepare notifications.");}}
    finally{setupBusy.current=false;}
  },[]);
  useEffect(()=>{alive.current=true;void setup();return()=>{alive.current=false;};},[setup]);
  async function enable(){
    if(busy||!reg.current||!key.current)return;
    setBusy(true);setNotice("");
    try{
      // Calling subscribe directly in the tap handler is required on iPhone.
      sub.current=sub.current||await reg.current.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key.current});
      await api("subscribe",sub.current.toJSON());setMode("registered");
    }catch(error){setMode(Notification.permission==="denied"?"blocked":"ready");setNotice(error instanceof Error?error.message:"Could not enable alerts.");}
    finally{setBusy(false);}
  }
  async function disable(){
    if(busy||!sub.current)return;
    setBusy(true);setNotice("");
    try{await api("unsubscribe",{endpoint:sub.current.endpoint});await sub.current.unsubscribe();sub.current=null;setMode("ready");}
    catch(error){setNotice(error instanceof Error?error.message:"Could not disable alerts.");}
    finally{setBusy(false);}
  }
  return <section className={styles.alertPanel} aria-label="Phone notifications">
    <div className={styles.alertHeading}><Bell size={21}/><div><h2>Phone notifications</h2><p>{mode==="registered"?"Alerts enabled on this device":"Get backup product alerts on your phone"}</p></div>{mode==="registered"&&<span className={styles.enabled}><CheckCircle2 size={15}/> On</span>}</div>
    {mode==="install"?<div className={styles.alertHelp}><p>Open StadiumOps in Safari, tap Share → Add to Home Screen, and open the saved app. Return here and enable alerts.</p></div>:
      mode==="unsupported"?<p className={styles.alertHelp}>Use the StadiumOps Home Screen web app on iPhone, or a browser that supports push notifications.</p>:
      mode==="blocked"?<><p className={styles.alertHelp}>Notifications are blocked. Allow them in your device settings, then check again.</p><button className={styles.secondary} onClick={setup}>Check again</button></>:
      mode==="registered"?<><p className={styles.alertHelp}>You'll receive alerts for new requests, pushes and deliveries, even when the app is closed.</p><button onClick={disable} disabled={busy} className={styles.secondary}><BellOff size={16}/>{busy?"Turning off…":"Turn off alerts"}</button></>:
      mode==="ready"?<button className={styles.primary} onClick={enable} disabled={busy}><Bell size={18}/>{busy?"Enabling…":"Enable alerts"}</button>:
      mode==="error"?<button className={styles.secondary} onClick={setup}>Retry notification setup</button>:<p className={styles.alertHelp}>Preparing notifications…</p>}
    {notice&&<p role="status" className={styles.alertHelp}>{notice}</p>}
  </section>;
}
