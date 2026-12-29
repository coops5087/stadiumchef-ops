"use client";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,Check,CheckCircle2,ClipboardList,Clock3,LockKeyhole,LogOut,MapPin,PackageCheck,RefreshCw,Truck,Warehouse,X,ChevronRight,ChevronDown,Bell,CalendarDays,Plus,Search,History,AlertTriangle} from "lucide-react";
import {BACKUP_LOCATIONS,BACKUP_API,BACKUP_FULFILLMENT_PATH,BACKUP_LABELS,BACKUP_ORDER,backupDateLabel,backupTime,backupTimestamp,validBackupDate,validBackupId,type BackupRequest,type BackupResult,type BackupStatus,type BackupEvent,type BackupEventHistory} from "../../../backup-product-types";
import {recordOpsTask} from "../../../analytics-client";
import BackupNotifications from "./notifications";
import styles from "./tracker.module.css";

type Tab=BackupStatus;
const stages=[
  {stage:"requested" as const,label:"Warehouse",sub:"Requested",Icon:ClipboardList},
  {stage:"pushing" as const,label:"On the way",sub:"Pushing",Icon:Truck},
  {stage:"delivered" as const,label:"Delivered",sub:"Confirmed",Icon:PackageCheck},
];
const emptyText={requested:"No products waiting for warehouse pickup.",pushing:"No products currently on the way to a stand.",delivered:"No delivered requests for this event."};
async function getJson(path:string,body?:unknown,signal?:AbortSignal){
  const response=await fetch(path,body===undefined?{cache:"no-store",signal}:
    {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal});
  const data=await response.json().catch(()=>({}));
  if(response.status===401){window.location.reload();throw new Error("Unlock Backup Product Tracker to continue.");}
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

type View={kind:"live"}|{kind:"event";id:string}|{kind:"legacy";date:string};
function viewKey(view:View){return view.kind==="event"?"event:"+view.id:view.kind==="legacy"?"date:"+view.date:"live";}

export default function BackupFulfillment({initialDate}:{initialDate:string}){
  const [today,setToday]=useState(initialDate),[view,setView]=useState<View>({kind:"live"}),[tab,setTab]=useState<Tab>("requested");
  const [records,setRecords]=useState<BackupRequest[]>([]),[loading,setLoading]=useState(true),[synced,setSynced]=useState(""),[syncError,setSyncError]=useState("");
  const [active,setActive]=useState<BackupEvent|null>(null),[shownEvent,setShownEvent]=useState<BackupEvent|null>(null),[activeOutstanding,setActiveOutstanding]=useState(0);
  const [filter,setFilter]=useState(""),[mutationBusy,setMutationBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState(""),[selected,setSelected]=useState("");
  const [showOpen,setShowOpen]=useState(false),[eventName,setEventName]=useState(""),[eventDate,setEventDate]=useState(initialDate),[showClose,setShowClose]=useState(false);
  const [history,setHistory]=useState<BackupEventHistory[]>([]),[historyLoading,setHistoryLoading]=useState(false),[historyError,setHistoryError]=useState(""),[search,setSearch]=useState("");
  const viewRef=useRef<View>({kind:"live"}),busyRef=useRef(false),epoch=useRef(0),fetching=useRef<AbortController|null>(null),deepLink=useRef("");
  const openRetry=useRef<{key:string;id:string}|null>(null),historyRequest=useRef(false);
  const todayRef=useRef(initialDate),historyDisclosure=useRef<HTMLDetailsElement|null>(null);
  useEffect(()=>{setShowClose(false);},[active?.id]);
  function chooseView(value:View,selectTab?:Tab,scroll=false){
    if(busyRef.current)return;
    if(viewKey(viewRef.current)!==viewKey(value)){
      epoch.current++;fetching.current?.abort();fetching.current=null;viewRef.current=value;setView(value);setRecords([]);setShownEvent(null);setLoading(true);setSynced("");setSyncError("");
    }
    if(selectTab)setTab(selectTab);
    setError("");setSuccess("");setSelected("");setFilter("");
    if(scroll){if(historyDisclosure.current)historyDisclosure.current.open=false;requestAnimationFrame(()=>window.scrollTo({top:0,behavior:"smooth"}));}
  }
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search),candidate=params.get("date"),event=params.get("event"),stage=params.get("stage"),target=params.get("request");
    if(validBackupId(event)){const next:View={kind:"event",id:event};viewRef.current=next;setView(next);}
    else if(validBackupDate(candidate)&&candidate<=initialDate){const next:View={kind:"legacy",date:candidate};viewRef.current=next;setView(next);}
    if(stage==="requested"||stage==="pushing"||stage==="delivered")setTab(stage);
    if(validBackupId(target)){deepLink.current=target;setSelected(target);}
  },[initialDate]);
  const refresh=useCallback(async()=>{
    if(busyRef.current||fetching.current)return;
    const controller=new AbortController(),sequence=epoch.current,target=viewRef.current,key=viewKey(target);
    fetching.current=controller;
    const query=target.kind==="event"?"?event="+encodeURIComponent(target.id):target.kind==="legacy"?"?date="+encodeURIComponent(target.date):"";
    try{
      const data=await getJson(BACKUP_API+query,undefined,controller.signal);
      if(sequence!==epoch.current||controller.signal.aborted||key!==viewKey(viewRef.current))return;
      if(!Array.isArray(data.records)||(target.kind==="event"&&data.event?.id!==target.id)||(target.kind==="legacy"&&data.date!==target.date))throw Error("Invalid tracker response.");
      setRecords(data.records);setShownEvent(data.event||null);setActive(data.activeEvent||null);setActiveOutstanding(Number(data.activeOutstanding)||0);
      setSynced(backupTime(new Date().toISOString()));setSyncError("");setLoading(false);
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
    fetching.current?.abort();fetching.current=null;void refresh();
    const resume=()=>{if(document.visibilityState==="visible")void refresh();};
    const timer=window.setInterval(resume,20000);
    document.addEventListener("visibilitychange",resume);window.addEventListener("online",resume);window.addEventListener("focus",resume);
    const restored=(e:PageTransitionEvent)=>{if(e.persisted)window.location.reload();};window.addEventListener("pageshow",restored);
    return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",resume);window.removeEventListener("online",resume);window.removeEventListener("focus",resume);window.removeEventListener("pageshow",restored);fetching.current?.abort();fetching.current=null;};
  },[view,refresh]);
  async function loadHistory(){
    if(historyRequest.current)return;
    historyRequest.current=true;setHistoryLoading(true);setHistoryError("");
    try{const data=await getJson(BACKUP_API+"/events");if(!Array.isArray(data.history))throw Error("Invalid event history.");setHistory(data.history);}
    catch(err){setHistoryError(err instanceof Error?err.message:"Unable to load history.");}
    finally{historyRequest.current=false;setHistoryLoading(false);}
  }
  function changeTab(next:Tab){if(busyRef.current)return;setError("");setSuccess("");setSelected("");setTab(next);}
  function startMutation(){if(busyRef.current)return false;busyRef.current=true;setMutationBusy(true);epoch.current++;fetching.current?.abort();fetching.current=null;setError("");setSuccess("");return true;}
  function endMutation(){busyRef.current=false;setMutationBusy(false);void refresh();}
  async function save(body:unknown,successMessage:string){
    if(!startMutation())return false;
    try{const data=await getJson(BACKUP_API,body) as BackupResult;setRecords(data.records);setSynced(backupTime(new Date().toISOString()));setSyncError("");setLoading(false);setSuccess(successMessage);return true;}
    catch(err){setError(err instanceof Error?err.message:"Could not save. Try again.");return false;}
    finally{endMutation();}
  }
  async function openEvent(e:FormEvent){
    e.preventDefault();if(!eventName.trim()||!validBackupDate(eventDate)||!startMutation())return;
    const key=JSON.stringify([eventName.trim(),eventDate]);if(openRetry.current?.key!==key)openRetry.current={key,id:crypto.randomUUID()};
    try{
      const data=await getJson(BACKUP_API+"/events",{action:"open",id:openRetry.current.id,name:eventName.trim(),date:eventDate});
      const event=data.ledger.event as BackupEvent;
      viewRef.current={kind:"live"};setView(viewRef.current);setActive(event);setShownEvent(event);setActiveOutstanding(0);setRecords([]);setTab("requested");setFilter("");setShowOpen(false);setEventName("");openRetry.current=null;setSuccess(event.name+" is now open for product requests.");void loadHistory();
    }catch(err){setError(err instanceof Error?err.message:"Unable to open event.");}
    finally{endMutation();}
  }
  async function closeEvent(){
    if(!active||!startMutation())return;
    const closing=active;
    try{
      const data=await getJson(BACKUP_API+"/events",{action:"close",id:closing.id,confirmOutstanding:activeOutstanding>0});
      setActive(null);setActiveOutstanding(0);setShowClose(false);
      const next:View={kind:"event",id:closing.id};viewRef.current=next;setView(next);setShownEvent(data.ledger.event);setRecords(data.ledger.records);setTab("requested");setFilter("");
      setSuccess(data.archivePending?"Event closed. History is preserved; the archive will finish before the next event opens.":closing.name+" closed. Its history has been saved.");
      void loadHistory();
    }catch(err){setError(err instanceof Error?err.message:"Unable to close event.");}
    finally{endMutation();}
  }
  async function logout(){
    if(!startMutation())return;
    try{await getJson(BACKUP_API+"/auth",{action:"logout"});setRecords([]);window.location.replace(BACKUP_FULFILLMENT_PATH);}
    catch(err){setError(err instanceof Error?err.message:"Unable to lock dashboard.");endMutation();}
  }
  async function advance(record:BackupRequest,actor:string){
    const pushing=record.status==="requested";
    const saved=await save({id:record.id,date:record.date,...(record.eventId?{eventId:record.eventId}:{}),action:pushing?"push":"deliver",actor},
      pushing?"Product marked as pushing to "+record.location+".":"Delivery confirmed at "+record.location+".");
    if(saved)recordOpsTask(pushing?"warehouse-push":"warehouse-delivery");return saved;
  }
  const counts=Object.fromEntries(BACKUP_ORDER.map(stage=>[stage,records.filter(r=>r.status===stage).length])) as Record<BackupStatus,number>;
  const visible=records.filter(r=>r.status===tab).filter(r=>!filter||r.location===filter)
    .sort((a,b)=>tab==="requested"?a.requestedAt.localeCompare(b.requestedAt):tab==="pushing"?(a.pushedAt||"").localeCompare(b.pushedAt||""):(b.deliveredAt||"").localeCompare(a.deliveredAt||""));
  const historyVisible=history.filter(item=>!search.trim()||[item.name,item.date,backupDateLabel(item.date)].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const canAct=view.kind==="legacy"||!!shownEvent&&!shownEvent.closedAt&&shownEvent.id===active?.id;
  const showingQueue=loading||!!shownEvent||view.kind==="legacy";
  return <main className={styles.shell}>
    <div className={styles.brand}>STADIUM <strong>OPS</strong></div>
    <div className={styles.fulfillmentNav}><a className="back-button persistent-back" href="/?section=warehouse"><ArrowLeft size={18}/> BACK TO WAREHOUSE</a><button type="button" className={styles.secondary} onClick={logout} disabled={mutationBusy}><LogOut size={16}/> Lock</button></div>
    <header className={styles.header}><div className={styles.headerIcon}><Warehouse size={30} strokeWidth={1.7}/></div><div><span className={styles.kicker}>CONCESSIONS / WAREHOUSE</span><h1>Backup Product Tracker</h1><p className={styles.orderIntro}><LockKeyhole size={14}/> Protected warehouse dashboard</p></div></header>
    <section className={styles.eventManager} aria-label="Event management">
      <div className={styles.eventHeading}><CalendarDays size={23}/><div><small>Current Event</small><h2>{active?.name||(loading?"Checking event…":"No Event Open")}</h2>{active&&<span>{backupDateLabel(active.date)}</span>}</div><span className={active?styles.eventOpenBadge:styles.eventClosedBadge}>{active?"Open":"Closed"}</span></div>
      {active?<button type="button" className={styles.secondary+" "+styles.eventAction} disabled={mutationBusy||!!syncError} onClick={()=>setShowClose(!showClose)}>{showClose?"Cancel":"Close Event"}</button>:
        !showOpen?<button type="button" className={styles.primary} disabled={mutationBusy||loading||!!syncError} onClick={()=>{setEventDate(todayRef.current);setShowOpen(true);}}><Plus size={19}/> Open Event</button>:null}
      {showOpen&&!active&&<form className={styles.form+" "+styles.eventForm} onSubmit={openEvent}>
        <label>Event Name<input required maxLength={100} value={eventName} onChange={e=>setEventName(e.target.value)} placeholder="Enter event name" disabled={mutationBusy}/></label>
        <label>Event Date<input type="date" required value={eventDate} onChange={e=>setEventDate(e.target.value)} disabled={mutationBusy}/></label>
        <div className={styles.eventButtons}><button className={styles.secondary} type="button" disabled={mutationBusy} onClick={()=>setShowOpen(false)}>Cancel</button><button className={styles.primary} type="submit" disabled={mutationBusy||!eventName.trim()||!validBackupDate(eventDate)}>{mutationBusy?"Opening…":"Open Event"}</button></div>
      </form>}
      {showClose&&active&&<div className={styles.closeWarning} role="status"><AlertTriangle size={22}/><div><strong>{activeOutstanding?activeOutstanding+" Outstanding Request"+(activeOutstanding===1?"":"s"):"Close this event?"}</strong><p>{activeOutstanding?"These requests will keep their current statuses in event history.":"All requests are delivered or the queue is empty."} New requests will be blocked until another event opens.</p><button type="button" className={styles.primary} disabled={mutationBusy||!!syncError} onClick={()=>void closeEvent()}>{mutationBusy?"Closing…":"Confirm Close Event"}</button></div></div>}
    </section>
    {error&&<div className={styles.error} role="alert">{error}</div>}
    {success&&<div className={styles.success} role="status"><CheckCircle2 size={21}/>{success}</div>}
    <details ref={historyDisclosure} className={styles.alertDisclosure} onToggle={e=>{if(e.currentTarget.open)void loadHistory();}}>
      <summary><History size={19}/> Event History <ChevronDown size={19}/></summary>
      <div className={styles.historyControls}>
        <div className={styles.historySearch}><Search size={17}/><input aria-label="Search event history" placeholder="Search by event name or date" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        {historyError&&<p className={styles.error} role="alert">{historyError}</p>}
        {historyLoading?<p className={styles.historyNote}>Loading event history…</p>:historyVisible.length?<div className={styles.historyList}>{historyVisible.map(item=><button type="button" className={styles.historyItem} key={item.id} disabled={mutationBusy} onClick={()=>chooseView(item.legacy?{kind:"legacy",date:item.date}:{kind:"event",id:item.id},"requested",true)}><CalendarDays size={20}/><span><strong>{item.name}</strong><small>{backupDateLabel(item.date)}{item.legacy?" · Date-Based Records":item.total!==undefined?" · "+item.total+" Request"+(item.total===1?"":"s"):""}</small>{!!item.outstanding&&<small className={styles.outstandingLabel}>{item.outstanding} Outstanding</small>}</span><ChevronRight size={18}/></button>)}</div>:<p className={styles.historyNote}>{search?"No matching events.":"Closed events will appear here by name and date."}</p>}
        <button type="button" className={styles.secondary} onClick={()=>void loadHistory()} disabled={historyLoading||mutationBusy}><RefreshCw size={16}/> Refresh History</button>
      </div>
    </details>
    <section className={styles.compactSync} aria-label="Tracker sync">
      <div className={styles.syncRow}><span><span className={styles.liveDot+(synced&&!syncError&&active?" "+styles.live:"")}/>{syncError?"Sync unavailable":loading?"Connecting…":synced?"Synced "+synced:"Connecting…"}{view.kind==="live"&&active&&synced&&!syncError?" · Live":""}</span><button type="button" onClick={()=>void refresh()} className={styles.refresh} disabled={mutationBusy} aria-label="Refresh tracker"><RefreshCw size={16}/> Refresh</button></div>
      {view.kind!=="live"&&<div className={styles.historyView}><span><CalendarDays size={16}/><span>{view.kind==="legacy"?"Previous Requests · "+backupDateLabel(view.date):shownEvent?shownEvent.name+" · "+backupDateLabel(shownEvent.date)+(shownEvent.closedAt?" · Closed":" · Open"):"Event History"}</span></span><button type="button" className={styles.secondary} disabled={mutationBusy} onClick={()=>chooseView({kind:"live"},"requested")}>Live</button></div>}
      {syncError&&<p className={styles.error} role="alert">{syncError} Tap Refresh to retry.</p>}
    </section>
    {showingQueue?<><div className={styles.workflow} aria-label="Request stages">
      {stages.map(({stage,label,sub,Icon})=><button key={stage} type="button" className={styles.stage+" "+(stage===tab?styles.activeStage:"")} data-stage={stage} disabled={mutationBusy} onClick={()=>changeTab(stage)} aria-pressed={stage===tab}><div><Icon size={21}/><strong>{loading?"—":counts[stage]}</strong></div><span>{label}</span><small>{sub}</small></button>)}
    </div>
    <section className={styles.queueHeader}><div><h2>{tab==="requested"?"Warehouse pickup queue":tab==="pushing"?"Products on the way":"Delivery history"}</h2><p>{shownEvent?.closedAt?"Closed Event · Read-Only History":tab==="requested"?"Pick the product, then confirm the push.":tab==="pushing"?"Stand team: confirm once the product arrives.":"Completed requests and confirmations."}</p></div><label>Stand<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All stands</option>{Array.from(new Set([...BACKUP_LOCATIONS,...records.map(r=>r.location)])).map(item=><option key={item}>{item}</option>)}</select></label></section>
    {loading?<p className={styles.empty}>Loading requests…</p>:visible.length?<div className={styles.queue}>{visible.map(record=><RequestCard key={record.id+"-"+record.status} record={record} action={canAct} onAction={advance} locked={mutationBusy||!!syncError} selected={selected===record.id}/>)}</div>:
      <div className={styles.empty}><Clock3 size={32}/><p>{filter?"No matching requests for this stand.":emptyText[tab]}</p></div>}</>:<div className={styles.empty}><CalendarDays size={30}/><p>Open an event to begin receiving product requests.</p></div>}
    <details className={styles.alertDisclosure}>
      <summary><Bell size={18}/> Phone notifications <ChevronDown size={19}/></summary>
      <BackupNotifications/>
    </details>
  </main>;
}
