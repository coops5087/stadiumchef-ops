"use client";
import {useState,useEffect,useMemo,useCallback,type FormEvent} from "react";
import {CheckCircle2,ClipboardList,Clock,RefreshCw,LockKeyhole,MapPin,ChevronRight,Download,Mail,Search,Wrench,Image as ImageIcon,Share2} from "lucide-react";
import {AREAS,MAINTENANCE_API,LABELS,day,stamp,orderRef,duration,summarize,csv,type WorkOrder,type Status} from "../../maintenance-types";
import s from "../maintenance.module.css";
type Filter="all"|Status;
const statusIcons={open:ClipboardList,progress:Clock,fixed:CheckCircle2};
export default function Manager(){
 const [records,setRecords]=useState<WorkOrder[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[synced,setSynced]=useState(""),[status,setStatus]=useState<Filter>("all"),[area,setArea]=useState(""),[search,setSearch]=useState(""),[start,setStart]=useState(""),[end,setEnd]=useState("");
 const [saving,setSaving]=useState(false),[editing,setEditing]=useState<{id:string;status:"progress"|"fixed"}|null>(null),[by,setBy]=useState(""),[note,setNote]=useState(""),[shareError,setShareError]=useState("");
 const refresh=useCallback(async()=>{
  setLoading(true);setError("");
  try{const r=await fetch(MAINTENANCE_API,{cache:"no-store"});if(r.status===401){window.location.reload();return;}const data=await r.json();if(!r.ok)throw Error(data.error||"Unable to load work orders.");setRecords(data.records);setSynced(new Date().toISOString());}
  catch(e){setError(e instanceof Error?e.message:"Unable to load work orders.");}finally{setLoading(false);}
 },[]);
 useEffect(()=>{void refresh();},[refresh]);
 const scope=useMemo(()=>records.filter(r=>(!area||r.area===area)&&(!start||day(r.createdAt)>=start)&&(!end||day(r.createdAt)<=end)&&(!search||[r.area,r.location,r.equipment,r.description,orderRef(r.id)].join(" ").toLowerCase().includes(search.trim().toLowerCase()))),[records,area,start,end,search]);
 const summary=summarize(scope);
 const filtered=useMemo(()=>scope.filter(r=>status==="all"||r.status===status).sort((a,b)=>((a.status==="fixed"?1:0)-(b.status==="fixed"?1:0))||b.createdAt.localeCompare(a.createdAt)),[scope,status]);
 const rangeLabel=(start||end)?(start||"Earliest")+" to "+(end||"Present"):"All dates";
 const reportTitle="StadiumOps Maintenance Progress — "+rangeLabel;
 function reportText(){
  const lines=["Mercedes-Benz Stadium | Food & Beverage Operations", "Maintenance progress report", "Reported date range: "+rangeLabel, area?"Area: "+area:"All areas",search?"Search: "+search:"","Generated: "+stamp(new Date().toISOString()),"","Total work orders: "+summary.total,"Open: "+summary.open,"In progress: "+summary.progress,"Fixed: "+summary.fixed+" ("+summary.percent+"%)","Average time to fix: "+summary.average,"","By area:",...summary.areas.map(([a,x])=>a+": "+x.open+" open / "+x.progress+" in progress / "+x.fixed+" fixed"),"","Outstanding work orders:"];
  const outstanding=scope.filter(x=>x.status!=="fixed").sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  // Keep the mailto draft compact on iOS; CSV contains every row and full notes.
  for(const r of outstanding.slice(0,5))lines.push(orderRef(r.id)+" | "+r.area+(r.location?" · "+r.location.slice(0,45):"")+" | "+r.equipment.slice(0,45)+" | "+LABELS[r.status]+" | "+stamp(r.createdAt));
  if(outstanding.length>5)lines.push("… "+(outstanding.length-5)+" additional outstanding work orders (see CSV).");
  if(!outstanding.length)lines.push("None.");
  lines.push("","Full work-order history: download the CSV in Maintenance Management.");
  return lines.filter(x=>x!==undefined).join("\n");
 }
 const csvFile=()=>new File([csv(scope)],"StadiumOps-Maintenance-"+day(new Date().toISOString())+".csv",{type:"text/csv;charset=utf-8"});
 function download(){
  const file=csvFile(),url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
 }
 async function share(){
  const file=csvFile();
  if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:reportTitle,text:reportText()});}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setShareError("Sharing unavailable. Download the CSV and attach it to an email.");}}
  else setShareError("File sharing is unavailable on this device. Download the CSV and attach it to an email.");
 }
 async function logout(){
  setError("");try{const r=await fetch(MAINTENANCE_API+"/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});if(!r.ok)throw Error("Unable to lock dashboard.");window.location.reload();}catch(e){setError(e instanceof Error?e.message:"Unable to lock dashboard.");}
 }
 async function update(e:FormEvent){
  e.preventDefault();if(!editing||saving)return;setSaving(true);setError("");
  try{const r=await fetch(MAINTENANCE_API,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({...editing,by,note})});if(r.status===401){window.location.reload();return;}const d=await r.json();if(!r.ok)throw Error(d.error||"Unable to update.");setRecords(prev=>prev.map(x=>x.id===d.record.id?d.record:x));setEditing(null);setNote("");setSynced(new Date().toISOString());}
  catch(e){setError(e instanceof Error?e.message:"Unable to update.");}finally{setSaving(false);}
 }
 const available=!!synced&&!loading&&!saving;
 return <>
  <div className={s.sync}><span>{loading?"Loading…":synced?"Updated "+stamp(synced):"Not synced"}</span><button className={s.secondary} onClick={refresh} disabled={loading||saving}><RefreshCw size={16}/> Refresh</button><button className={s.secondary} onClick={logout} aria-label="Lock management"><LockKeyhole size={17}/> Lock</button></div>
  {error&&<p className={s.error} role="alert">{error}</p>}
  <div className={s.workflow}>{(["open","progress","fixed"] as Status[]).map(key=>{const Icon=statusIcons[key];return <button key={key} className={s.stage} data-status={key} aria-pressed={status===key} onClick={()=>setStatus(status===key?"all":key)}><div><Icon size={22}/><strong>{summary[key]}</strong></div><span>{LABELS[key]}</span></button>;})}</div>
  <div className={s.filterPanel}>
   <label><Search size={17}/> Search<input placeholder="Equipment, location or work order" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <label>Area<select value={area} onChange={e=>setArea(e.target.value)}><option value="">All areas</option>{AREAS.map(x=><option key={x}>{x}</option>)}</select></label>
   <details className={s.details}><summary>Date range <span>{rangeLabel}</span><ChevronRight size={19}/></summary><div className={s.dates}><label>From<input type="date" value={start} max={end||undefined} onChange={e=>setStart(e.target.value)}/></label><label>To<input type="date" value={end} min={start||undefined} onChange={e=>setEnd(e.target.value)}/></label></div><button className={s.secondary} onClick={()=>{setStart("");setEnd("");}}>Clear dates</button></details>
  </div>
  <details className={s.analysis}><summary><ClipboardList size={22}/> Work order progress & reports <ChevronRight size={20}/></summary>
   <div className={s.analysisBody}><div className={s.metrics}><div><span>Total work orders</span><strong>{summary.total}</strong></div><div><span>Completion</span><strong>{summary.percent}%</strong></div><div><span>Avg. time to fix</span><strong>{summary.average}</strong></div></div>
    <div className={s.progressTrack} aria-label={summary.percent+" percent fixed"}><div style={{width:summary.percent+"%"}}/></div>
    <p className={s.muted}>Reports include all statuses for the selected area, date range and search.</p>
    {summary.areas.map(([a,x])=><div className={s.areaRow} key={a}><strong>{a}</strong><span>{x.open} open · {x.progress} in progress · {x.fixed} fixed</span></div>)}
    <div className={s.reportButtons}><button className={s.secondary} disabled={!available} onClick={download}><Download size={18}/> Download CSV</button><a aria-disabled={!available} className={s.secondary} href={available?"mailto:?subject="+encodeURIComponent(reportTitle)+"&body="+encodeURIComponent(reportText()):undefined}><Mail size={18}/> Email summary</a><button className={s.secondary} disabled={!available} onClick={share}><Share2 size={18}/> Share full CSV</button></div>
    {shareError&&<p className={s.error} role="alert">{shareError}</p>}
   </div>
  </details>
  <div className={s.queueTitle}><h2>{status==="all"?"All work orders":LABELS[status]+" work orders"}</h2>{status!=="all"&&<button className={s.secondary} onClick={()=>setStatus("all")}>Show all</button>}<span>{filtered.length}</span></div>
  {loading&&!synced?<p className={s.empty}>Loading work orders…</p>:!filtered.length?<p className={s.empty}>{!synced?"Unable to load work orders.":records.length?"No work orders match these filters.":"No maintenance requests yet."}</p>:<div className={s.queue}>{filtered.map(r=>{
   const fixed=r.updates.findLast(x=>x.status==="fixed");
   return <article className={s.card} data-status={r.status} key={r.id}><div className={s.cardTop}><div><small>{orderRef(r.id)}</small><h3>{r.equipment}</h3><p className={s.location}><MapPin size={17}/>{r.area}{r.location?" · "+r.location:""}</p></div><span className={s.badge}>{LABELS[r.status]}</span></div>
    <p className={s.description}>{r.description}</p>
    <div className={s.timestamps}><span>Reported</span><strong>{stamp(r.createdAt)}</strong><span>{fixed?"Fixed":r.status==="progress"?"In progress since":"Last updated"}</span><strong>{stamp(r.updates.at(-1)!.at)}</strong><span>{fixed?"Time to fix":"Age"}</span><strong>{duration(Date.parse(fixed?.at||new Date().toISOString())-Date.parse(r.createdAt))}</strong></div>
    {r.photo&&<details className={s.details}><summary><ImageIcon size={18}/> View equipment photo <ChevronRight size={19}/></summary><Photo id={r.id}/></details>}
    <details className={s.details}><summary>Work order history <ChevronRight size={19}/></summary><div className={s.history}>{r.updates.map((u,i)=><div key={i}><strong>{LABELS[u.status]}{u.by?" · "+u.by:""}</strong><span>{stamp(u.at)}</span>{u.note&&<p>{u.note}</p>}</div>)}</div></details>
    {r.status!=="fixed"&&(editing?.id===r.id?<form onSubmit={update} className={s.updateForm}><strong>{editing.status==="fixed"?"Confirm equipment is fixed":"Mark in progress"}</strong><label>Manager name (optional)<input value={by} maxLength={100} onChange={e=>setBy(e.target.value)}/></label><label>Update notes (optional)<textarea value={note} maxLength={1000} rows={2} onChange={e=>setNote(e.target.value)} placeholder="Repair details or work order update"/></label><div className={s.actions}><button type="button" className={s.secondary} disabled={saving} onClick={()=>setEditing(null)}>Cancel</button><button className={editing.status==="fixed"?s.fixedButton:s.progressButton} disabled={saving||loading} type="submit">{saving?"Saving…":editing.status==="fixed"?"Confirm fixed":"Confirm in progress"}</button></div></form>:<div className={s.actions}>{r.status==="open"&&<button className={s.progressButton} disabled={saving||loading} onClick={()=>{setEditing({id:r.id,status:"progress"});setNote("");}}><Wrench size={17}/> In progress</button>}<button className={s.fixedButton} disabled={saving||loading} onClick={()=>{setEditing({id:r.id,status:"fixed"});setNote("");}}><CheckCircle2 size={18}/> Mark fixed</button></div>)}
   </article>;
  })}</div>}
 </>;
}
// Fetch photos only when their disclosure is visible, keeping the work-order list fast.
function Photo({id}:{id:string}){
 const [open,setOpen]=useState(false);
 const ref=useCallback((node:HTMLDivElement|null)=>{if(!node)return;const details=node.closest("details");if(!details)return;const change=()=>{if(details.open)setOpen(true);};change();details.addEventListener("toggle",change);return()=>details.removeEventListener("toggle",change);},[]);
 const [failed,setFailed]=useState(false);
 return <div className={s.photoView} ref={ref}>{open&&(failed?<p className={s.error}>Photo unavailable. Refresh and try again.</p>:<img alt="Reported equipment issue" src={MAINTENANCE_API+"/photo?id="+encodeURIComponent(id)} onError={()=>setFailed(true)}/>)}</div>;
}
