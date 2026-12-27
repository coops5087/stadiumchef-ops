"use client";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,Check,CheckCircle2,ChevronRight,ClipboardList,Clock3,MapPin,PackageCheck,PackagePlus,RefreshCw,Truck,Warehouse,X} from "lucide-react";
import {BACKUP_PRODUCTS,BACKUP_LOCATIONS,BACKUP_UNITS,BACKUP_SOURCES,BACKUP_API,BACKUP_LABELS,BACKUP_ORDER,backupDate,backupDateLabel,backupTime,backupTimestamp,validBackupDate,validBackupId,type BackupRequest,type BackupResult,type BackupStatus} from "../../../backup-product-types";
import BackupNotifications from "./notifications";
import styles from "./tracker.module.css";

type Tab="new"|BackupStatus;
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
  if(!response.ok)throw new Error(data.error||"Connection failed. Try again.");
  return data;
}

function RequestCard({record,action,onAction,locked,selected}:{record:BackupRequest;action?:boolean;onAction?:(item:BackupRequest,actor:string,source:string)=>Promise<boolean>;locked:boolean;selected:boolean}){
  const [confirm,setConfirm]=useState(false),[actor,setActor]=useState(""),[source,setSource]=useState(""),[saving,setSaving]=useState(false);
  const current=BACKUP_ORDER.indexOf(record.status),isPush=record.status==="requested";
  const statusStyle=record.status==="requested"?styles.requested:record.status==="pushing"?styles.pushing:styles.delivered;
  async function submit(event:FormEvent){
    event.preventDefault();
    if(!actor.trim()||saving||locked||!onAction)return;
    setSaving(true);
    try{if(await onAction(record,actor.trim(),source))setConfirm(false);}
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
        {isPush&&<label>Picked from (optional)<select value={source} onChange={e=>setSource(e.target.value)} disabled={saving}><option value="">Select pick area</option>{BACKUP_SOURCES.map(item=><option key={item}>{item}</option>)}</select></label>}
        <button type="submit" className={isPush?styles.pushButton:styles.deliverButton} disabled={!actor.trim()||saving||locked}>{saving?"Saving…":isPush?"Confirm push":"Confirm delivered"}</button>
      </form>)}
  </article>;
}

export default function BackupTracker({initialDate}:{initialDate:string}){
  const [today,setToday]=useState(initialDate),[date,setDate]=useState(initialDate),[tab,setTab]=useState<Tab>("new");
  const [records,setRecords]=useState<BackupRequest[]>([]),[loading,setLoading]=useState(true),[synced,setSynced]=useState(""),[syncError,setSyncError]=useState("");
  const [product,setProduct]=useState(""),[location,setLocation]=useState(""),[quantity,setQuantity]=useState(""),[unit,setUnit]=useState("Cases"),[requester,setRequester]=useState(""),[note,setNote]=useState("");
  const [filter,setFilter]=useState(""),[mutationBusy,setMutationBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState(""),[selected,setSelected]=useState("");
  const dateRef=useRef(initialDate),busyRef=useRef(false),epoch=useRef(0),fetching=useRef<AbortController|null>(null),retry=useRef<{signature:string;id:string}|null>(null),deepLink=useRef("");
  const todayRef=useRef(initialDate);
  function chooseDate(value:string,selectTab?:Tab){
    if(!validBackupDate(value)||value>todayRef.current||busyRef.current)return;
    if(dateRef.current!==value){epoch.current++;fetching.current?.abort();dateRef.current=value;setDate(value);setRecords([]);setLoading(true);setSynced("");setSyncError("");}
    if(selectTab)setTab(selectTab);else if(value!==todayRef.current)setTab(old=>old==="new"?"requested":old);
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
    return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",resume);window.removeEventListener("online",resume);window.removeEventListener("focus",resume);fetching.current?.abort();fetching.current=null;};
  },[date,refresh]);
  function changeTab(next:Tab){
    if(busyRef.current)return;
    setError("");setSuccess("");setSelected("");
    if(next==="new"&&dateRef.current!==todayRef.current){chooseDate(todayRef.current,"new");return;}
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
  async function submitRequest(event:FormEvent){
    event.preventDefault();
    if(busyRef.current||!product||!location||!requester.trim()||!(Number(quantity)>0))return;
    const fields={date:dateRef.current,product,location,quantity:Number(quantity),unit,requester:requester.trim(),note:note.trim()};
    const signature=JSON.stringify(fields);
    if(retry.current?.signature!==signature)retry.current={signature,id:crypto.randomUUID()};
    if(await save({action:"request",id:retry.current.id,...fields},"Request sent to the warehouse.")){
      retry.current=null;setProduct("");setQuantity("");setNote("");
    }
  }
  async function advance(record:BackupRequest,actor:string,source:string){
    const pushing=record.status==="requested";
    return save({id:record.id,date:record.date,action:pushing?"push":"deliver",actor,source:pushing?source:undefined},
      pushing?"Product marked as pushing to "+record.location+".":"Delivery confirmed at "+record.location+".");
  }
  const counts=Object.fromEntries(BACKUP_ORDER.map(stage=>[stage,records.filter(r=>r.status===stage).length])) as Record<BackupStatus,number>;
  const visible=records.filter(r=>tab==="new"||r.status===tab).filter(r=>tab==="new"||!filter||r.location===filter)
    .sort((a,b)=>tab==="requested"?a.requestedAt.localeCompare(b.requestedAt):tab==="pushing"?(a.pushedAt||"").localeCompare(b.pushedAt||""):tab==="delivered"?(b.deliveredAt||"").localeCompare(a.deliveredAt||""):b.requestedAt.localeCompare(a.requestedAt));
  return <main className={styles.shell}>
    <div className={styles.brand}>STADIUM <strong>OPS</strong></div>
    <a className="back-button persistent-back" href="/?section=concessions"><ArrowLeft size={18}/> BACK TO CONCESSIONS</a>
    <header className={styles.header}><div className={styles.headerIcon}><Warehouse size={30} strokeWidth={1.7}/></div><div><span className={styles.kicker}>CONCESSIONS / WAREHOUSE</span><h1>Backup Product Request</h1></div></header>
    <BackupNotifications/>
    <section className={styles.syncPanel} aria-label="Tracker date and sync">
      <div className={styles.dateRow}><label>Request date<input aria-label="Request date" type="date" max={today} value={date} onChange={e=>chooseDate(e.target.value)} disabled={mutationBusy}/></label>{date!==today&&<button className={styles.secondary} disabled={mutationBusy} onClick={()=>chooseDate(today,"requested")}>Today</button>}</div>
      <div className={styles.syncRow}><span><span className={styles.liveDot+(synced&&!syncError?" "+styles.live:"")}/>{syncError?"Sync unavailable":loading?"Connecting…":synced?"Synced "+synced:"Connecting…"}{date===today&&synced&&!syncError?" · Live":""}</span><button onClick={()=>void refresh()} className={styles.refresh} disabled={mutationBusy} aria-label="Refresh tracker"><RefreshCw size={16}/> Refresh</button></div>
      {date!==today&&<p className={styles.historyNote}>Viewing {backupDateLabel(date)}. You can still confirm outstanding requests from this day.</p>}
      {syncError&&<p className={styles.error} role="alert">{syncError} Tap Refresh to retry.</p>}
    </section>
    <div className={styles.workflow} aria-label="Request stages">
      {stages.map(({stage,label,sub,Icon})=><button key={stage} type="button" className={styles.stage+" "+(stage===tab?styles.activeStage:"")} data-stage={stage} disabled={mutationBusy} onClick={()=>changeTab(stage)} aria-pressed={stage===tab}><div><Icon size={21}/><strong>{loading?"—":counts[stage]}</strong></div><span>{label}</span><small>{sub}</small></button>)}
    </div>
    <button type="button" className={styles.newButton+(tab==="new"?" "+styles.newActive:"")} aria-pressed={tab==="new"} onClick={()=>changeTab("new")} disabled={mutationBusy}><PackagePlus size={23}/> New product request <ChevronRight size={21}/></button>
    {error&&<div className={styles.error} role="alert">{error}</div>}
    {success&&<div className={styles.success} role="status"><CheckCircle2 size={21}/>{success}</div>}
    {tab==="new"?<section className={styles.formPanel}>
      <h2>Request backup product</h2>
      <form className={styles.form} onSubmit={submitRequest}>
        <label>Product<select required value={product} onChange={e=>setProduct(e.target.value)} disabled={mutationBusy}><option value="">Select product</option>{BACKUP_PRODUCTS.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Going to<select required value={location} onChange={e=>setLocation(e.target.value)} disabled={mutationBusy}><option value="">Select concession stand</option>{BACKUP_LOCATIONS.map(item=><option key={item}>{item}</option>)}</select></label>
        <div className={styles.formSplit}><label>Quantity<input required type="number" inputMode="decimal" min=".01" max="9999" step=".01" placeholder="0" value={quantity} onChange={e=>setQuantity(e.target.value)} disabled={mutationBusy}/></label><label>Unit<select value={unit} onChange={e=>setUnit(e.target.value)} disabled={mutationBusy}>{BACKUP_UNITS.map(item=><option key={item}>{item}</option>)}</select></label></div>
        <label>Requested by<input required type="text" autoComplete="name" placeholder="Enter your name" maxLength={80} value={requester} onChange={e=>setRequester(e.target.value)} disabled={mutationBusy}/></label>
        <label>Notes (optional)<textarea rows={2} placeholder="Special instructions" maxLength={250} value={note} onChange={e=>setNote(e.target.value)} disabled={mutationBusy}/></label>
        <button type="submit" className={styles.primary} disabled={mutationBusy||loading||date!==today||!product||!location||!requester.trim()||!(Number(quantity)>0)}><PackagePlus size={19}/>{mutationBusy?"Sending request…":"Submit request"}</button>
      </form>
    </section>:<section className={styles.queueHeader}><div><h2>{tab==="requested"?"Warehouse pickup queue":tab==="pushing"?"Products on the way":"Delivery history"}</h2><p>{tab==="requested"?"Pick the product, then confirm the push.":tab==="pushing"?"Stand team: confirm once the product arrives.":"Completed requests and confirmations."}</p></div><label>Stand<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All stands</option>{Array.from(new Set([...BACKUP_LOCATIONS,...records.map(r=>r.location)])).map(item=><option key={item}>{item}</option>)}</select></label></section>}
    {tab==="new"&&records.length>0&&<h2 className={styles.recentHeading}>Recent requests</h2>}
    {loading?<p className={styles.empty}>Loading requests…</p>:visible.length?<div className={styles.queue}>{(tab==="new"?visible.slice(0,5):visible).map(record=><RequestCard key={record.id+"-"+record.status} record={record} action={tab!=="new"} onAction={advance} locked={mutationBusy} selected={selected===record.id}/>)}</div>:
      tab!=="new"?<div className={styles.empty}><Clock3 size={32}/><p>{filter?"No matching requests for this stand.":emptyText[tab]}</p></div>:null}
  </main>;
}
