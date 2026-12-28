"use client";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,Check,CheckCircle2,ClipboardList,Clock3,LockKeyhole,LogOut,MapPin,PackageCheck,RefreshCw,Truck,Warehouse,X,ChevronRight,ChevronDown,Bell,CalendarDays} from "lucide-react";
import {BACKUP_LOCATIONS,BACKUP_API,BACKUP_FULFILLMENT_PATH,BACKUP_LABELS,BACKUP_ORDER,backupDateLabel,backupTime,backupTimestamp,validBackupDate,validBackupId,type BackupRequest,type BackupResult,type BackupStatus} from "../../../backup-product-types";
import BackupNotifications from "./notifications";
import styles from "./tracker.module.css";

type Tab=BackupStatus;
const stages=[
  {stage:"requested" as const,label:"Warehouse",sub:"Requested",Icon:ClipboardList},
  {stage:"pushing" as const,label:"On the way",sub:"Pushing",Icon:Truck},
  {stage:"delivered" as const,label:"Delivered",sub:"Confirmed",Icon:PackageCheck},
];
const emptyText={requested:"No products waiting for warehouse pickup.",pushing:"No products currently on the way to a stand.",delivered:"No delivered requests for this date."};
async function getJson(path:string,body?:unknown,signal?:AbortSignal){
  const response=await fetch(path,body===undefined?{cache:"no-store",signal}:
    {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal});
  const data=await response.json().catch(()=>({}));
  if(response.status===401){window.location.reload();throw new Error("Unlock Fulfillment to continue.");}
  if(!response.ok)throw new Error(data.error||"Connection failed. Try again.");
  return data;
}

function RequestCard({record,action,onAction,locked,selected}:{record:BackupRequest;action?:boolean;onAction?:(item:BackupRequest,actor:string)=>Promise<boolean>;locked:boolean;selected:boolean}){
  const [confirm,setConfirm]=useState(false),[actor,setActor]=useState(""),[saving,setSaving]=useState(false);
  const current=BACKUP_ORDER.indexOf(record.status),isPush=record.status==="requested";
  const statusStyle=record.status==="requested"?styles.requested:record.status==="pushing"?styles.pushing:styles.delivered;
  async function submit(event:FormEvent){
    event.preventDefault();
    if(!actor.trim()||saving||locked||!onAction)return;
    setSaving(true);
    try{if(await onAction(record,actor.trim()))setConfirm(false);}
    finally{setSaving(false);}
  }
  return <article id={"backup-"+record.id} className={styles.card+" "+statusStyle+(selected?" "+styles.selected:"")}>
    <div className={styles.cardTop}><div className={styles.cardProduct}><h3>{record.product}</h3><span className={styles.location}><MapPin size={17}/>{record.location}</span></div><div className={styles.qty}><strong>{record.quantity}</strong><span>{record.unit}</span></div></div>
    <div className={styles.statusBadge}><span/>{BACKUP_LABELS[record.status]}</div>
    <div className={styles.timeline} aria-label={"Status: "+BACKUP_LABELS[record.status]}>
      {stages.map(({stage,sub,Icon},index)=><div key={stage} className={(index<=current?styles.done:"")+" "+(index===current?styles.current:"")}><span className={styles.timelineIcon}>{index<current?<Check size={14}/>:<Icon size={16}/>}</span><span>{sub}</span></div>)}
    </div>
    <dl className={styles.audit}>
      <div><dt>Requested by</dt><dd>{record.requester}<small>{backupTimestamp(record.requestedAt,record.date)}</small></dd></div>
      {record.pushedBy&&record.pushedAt&&<div><dt>Pushed by{record.source?" · "+record.source:""}</dt><dd>{record.pushedBy}<small>{backupTimestamp(record.pushedAt,record.date)}</small></dd></div>}
      {record.deliveredBy&&record.deliveredAt&&<div><dt>Received by</dt><dd>{record.deliveredBy}<small>{backupTimestamp(record.deliveredAt,record.date)}</small></dd></div>}
    </dl>
    {record.note&&<p className={styles.note}>{record.note}</p>}
    {action&&record.status!=="delivered"&&(!confirm?<button type="button" className={isPush?styles.pushButton:styles.deliverButton} disabled={locked} onClick={()=>setConfirm(true)}>{isPush?<Truck size={20}/>:<CheckCircle2 size={20}/>} {isPush?"Mark pushing to stand":"Confirm delivery"}<ChevronRight size={18}/></button>:
      <form className={styles.confirmForm} onSubmit={submit}>
        <div className={styles.confirmHeading}><strong>{isPush?"Confirm warehouse push":"Confirm stand delivery"}</strong><button className={styles.iconButton} type="button" disabled={saving} onClick={()=>setConfirm(false)} aria-label="Cancel confirmation"><X size={18}/></button></div>
        <label>Your name<input autoComplete="name" maxLength={80} value={actor} onChange={e=>setActor(e.target.value)} placeholder={isPush?"Warehouse team member":"Stand team member"} required disabled={saving}/></label>
        <button type="submit" className={isPush?styles.pushButton:styles.deliverButton} disabled={!actor.trim()||saving||locked}>{saving?"Saving…":isPush?"Confirm push":"Confirm delivered"}</button>
      </form>)}
  </article>;
}

export default function BackupFulfillment({initialDate}:{initialDate:string}){
  const [today,setToday]=useState(initialDate),[date,setDate]=useState(initialDate),[tab,setTab]=useState<Tab>("requested");
  const [records,setRecords]=useState<BackupRequest[]>([]),[loading,setLoading]=useState(true),[synced,setSynced]=useState(""),[syncError,setSyncError]=useState("");
  const [filter,setFilter]=useState(""),[mutationBusy,setMutationBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState(""),[selected,setSelected]=useState("");
  const dateRef=useRef(initialDate),busyRef=useRef(false),epoch=useRef(0),fetching=useRef<AbortController|null>(null),deepLink=useRef("");
  const todayRef=useRef(initialDate);
  function chooseDate(value:string,selectTab?:Tab){
    if(!validBackupDate(value)||value>todayRef.current||busyRef.current)return;
    if(dateRef.current!==value){epoch.current++;fetching.current?.abort();dateRef.current=value;setDate(value);setRecords([]);setLoading(true);setSynced("");setSyncError("");}
    if(selectTab)setTab(selectTab);
    setError("");setSuccess("");setSelected("");setFilter("");
  }
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search),candidate=params.get("date"),stage=params.get("stage"),target=params.get("request");
    if(validBackupDate(candidate)&&candidate<=initialDate){dateRef.current=candidate;setDate(candidate);if(stage!=="requested"&&stage!=="pushing"&&stage!=="delivered"&&candidate!==initialDate)setTab("requested");}
    if(stage==="requested"||stage==="pushing"||stage==="delivered")setTab(stage);
    if(validBackupId(target)){deepLink.current=target;setSelected(target);}
  },[initialDate]);
  const refresh=useCallback(async()=>{
    if(busyRef.current||fetching.current)return;
    const controller=new AbortController(),sequence=epoch.current,target=dateRef.current;
    fetching.current=controller;
    try{
      const data=await getJson(BACKUP_API+"?date="+encodeURIComponent(target),undefined,controller.signal);
      if(sequence!==epoch.current||controller.signal.aborted||target!==dateRef.current)return;
      if(!Array.isArray(data.records)||data.date!==target)throw new Error("Invalid tracker response.");
      setRecords(data.records);setSynced(backupTime(new Date().toISOString()));setSyncError("");setLoading(false);
      if(validBackupDate(data.today)){todayRef.current=data.today;setToday(data.today);}
      if(deepLink.current){
        const item=(data.records as BackupRequest[]).find(r=>r.id===deepLink.current);
        if(item){setTab(item.status);setSelected(item.id);requestAnimationFrame(()=>document.getElementById("backup-"+item.id)?.scrollIntoView({block:"center",behavior:"smooth"}));}
        deepLink.current="";
      }
    }catch(err){
      if(sequence===epoch.current&&!controller.signal.aborted){setSyncError(err instanceof Error?err.message:"Unable to sync. Refresh to retry.");setLoading(false);}
    }finally{if(fetching.current===controller)fetching.current=null;}
  },[]);
  useEffect(()=>{
    // Cancel an old-date fetch immediately, then start the newly chosen day.
    fetching.current?.abort();fetching.current=null;void refresh();
    const resume=()=>{if(document.visibilityState==="visible")void refresh();};
    const timer=window.setInterval(resume,20000);
    document.addEventListener("visibilitychange",resume);window.addEventListener("online",resume);window.addEventListener("focus",resume);
    const restored=(e:PageTransitionEvent)=>{if(e.persisted)window.location.reload();};window.addEventListener("pageshow",restored);
    return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",resume);window.removeEventListener("online",resume);window.removeEventListener("focus",resume);window.removeEventListener("pageshow",restored);fetching.current?.abort();fetching.current=null;};
  },[date,refresh]);
  function changeTab(next:Tab){
    if(busyRef.current)return;
    setError("");setSuccess("");setSelected("");
    setTab(next);
  }
  async function save(body:unknown,successMessage:string){
    if(busyRef.current)return false;
    busyRef.current=true;setMutationBusy(true);epoch.current++;fetching.current?.abort();fetching.current=null;setError("");setSuccess("");
    try{
      const data=await getJson(BACKUP_API,body) as BackupResult;
      if(data.record.date===dateRef.current){setRecords(data.records);setSynced(backupTime(new Date().toISOString()));setSyncError("");setLoading(false);}
      setSuccess(successMessage);return true;
    }catch(err){setError(err instanceof Error?err.message:"Could not save. Try again.");return false;}
    finally{busyRef.current=false;setMutationBusy(false);void refresh();}
  }
  async function logout(){
    if(busyRef.current)return;
    busyRef.current=true;setMutationBusy(true);setError("");epoch.current++;fetching.current?.abort();fetching.current=null;
    try{await getJson(BACKUP_API+"/auth",{action:"logout"});setRecords([]);window.location.replace(BACKUP_FULFILLMENT_PATH);}
    catch(err){busyRef.current=false;setMutationBusy(false);setError(err instanceof Error?err.message:"Unable to lock dashboard.");void refresh();}
  }
  async function advance(record:BackupRequest,actor:string){
    const pushing=record.status==="requested";
    return save({id:record.id,date:record.date,action:pushing?"push":"deliver",actor},
      pushing?"Product marked as pushing to "+record.location+".":"Delivery confirmed at "+record.location+".");
  }
  const counts=Object.fromEntries(BACKUP_ORDER.map(stage=>[stage,records.filter(r=>r.status===stage).length])) as Record<BackupStatus,number>;
  const visible=records.filter(r=>r.status===tab).filter(r=>!filter||r.location===filter)
    .sort((a,b)=>tab==="requested"?a.requestedAt.localeCompare(b.requestedAt):tab==="pushing"?(a.pushedAt||"").localeCompare(b.pushedAt||""):(b.deliveredAt||"").localeCompare(a.deliveredAt||""));
  return <main className={styles.shell}>
    <div className={styles.brand}>STADIUM <strong>OPS</strong></div>
    <div className={styles.fulfillmentNav}><a className="back-button persistent-back" href="/?section=warehouse"><ArrowLeft size={18}/> BACK TO WAREHOUSE</a><button type="button" className={styles.secondary} onClick={logout} disabled={mutationBusy}><LogOut size={16}/> Lock</button></div>
    <header className={styles.header}><div className={styles.headerIcon}><Warehouse size={30} strokeWidth={1.7}/></div><div><span className={styles.kicker}>CONCESSIONS / WAREHOUSE</span><h1>Backup Product Fulfillment</h1><p className={styles.orderIntro}><LockKeyhole size={14}/> Protected warehouse dashboard</p></div></header>
    <section className={styles.compactSync} aria-label="Tracker sync">
      <div className={styles.syncRow}><span><span className={styles.liveDot+(synced&&!syncError?" "+styles.live:"")}/>{syncError?"Sync unavailable":loading?"Connecting…":synced?"Synced "+synced:"Connecting…"}{date===today&&synced&&!syncError?" · Live":""}</span><button onClick={()=>void refresh()} className={styles.refresh} disabled={mutationBusy} aria-label="Refresh tracker"><RefreshCw size={16}/> Refresh</button></div>
      {date!==today&&<div className={styles.historyView}><span><CalendarDays size={16}/> Viewing {backupDateLabel(date)}</span><button type="button" className={styles.secondary} disabled={mutationBusy} onClick={()=>chooseDate(today,"requested")}>Today</button></div>}
      {syncError&&<p className={styles.error} role="alert">{syncError} Tap Refresh to retry.</p>}
    </section>
    <div className={styles.workflow} aria-label="Request stages">
      {stages.map(({stage,label,sub,Icon})=><button key={stage} type="button" className={styles.stage+" "+(stage===tab?styles.activeStage:"")} data-stage={stage} disabled={mutationBusy} onClick={()=>changeTab(stage)} aria-pressed={stage===tab}><div><Icon size={21}/><strong>{loading?"—":counts[stage]}</strong></div><span>{label}</span><small>{sub}</small></button>)}
    </div>
    {error&&<div className={styles.error} role="alert">{error}</div>}
    {success&&<div className={styles.success} role="status"><CheckCircle2 size={21}/>{success}</div>}
    <section className={styles.queueHeader}><div><h2>{tab==="requested"?"Warehouse pickup queue":tab==="pushing"?"Products on the way":"Delivery history"}</h2><p>{tab==="requested"?"Pick the product, then confirm the push.":tab==="pushing"?"Stand team: confirm once the product arrives.":"Completed requests and confirmations."}</p></div><label>Stand<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All stands</option>{Array.from(new Set([...BACKUP_LOCATIONS,...records.map(r=>r.location)])).map(item=><option key={item}>{item}</option>)}</select></label></section>
    {loading?<p className={styles.empty}>Loading requests…</p>:visible.length?<div className={styles.queue}>{visible.map(record=><RequestCard key={record.id+"-"+record.status} record={record} action onAction={advance} locked={mutationBusy} selected={selected===record.id}/>)}</div>:
      <div className={styles.empty}><Clock3 size={32}/><p>{filter?"No matching requests for this stand.":emptyText[tab]}</p></div>}
    <details className={styles.alertDisclosure}>
      <summary><CalendarDays size={18}/> Event history <ChevronDown size={19}/></summary>
      <div className={styles.historyControls}>
        <div className={styles.dateRow}><label>Request date<input aria-label="Request date" type="date" max={today} value={date} onChange={e=>{const value=e.target.value;if(!validBackupDate(value)||value>todayRef.current||busyRef.current)return;chooseDate(value,"requested");requestAnimationFrame(()=>window.scrollTo({top:0,behavior:"smooth"}));}} disabled={mutationBusy}/></label>{date!==today&&<button type="button" className={styles.secondary} disabled={mutationBusy} onClick={()=>{chooseDate(today,"requested");window.scrollTo({top:0,behavior:"smooth"});}}>Today</button>}</div>
        <p className={styles.historyNote}>Choose a past event date to review requests and confirm outstanding deliveries.</p>
      </div>
    </details>
    <details className={styles.alertDisclosure}>
      <summary><Bell size={18}/> Phone notifications <ChevronDown size={19}/></summary>
      <BackupNotifications/>
    </details>
  </main>;
}

