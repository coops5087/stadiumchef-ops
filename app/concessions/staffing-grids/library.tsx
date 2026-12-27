"use client";
import {useRef,useState} from "react";
import {ArrowLeft,CalendarDays,CheckCircle2,ChevronRight,FileText,Plus,Search,Trash2,UploadCloud,UsersRound,X} from "lucide-react";
import {STAFFING_GRID_MAX_BYTES,gridDateLabel,gridGroupKey,gridLibraryPath,type StaffingGrid} from "../../staffing-grid-types";

function today(){
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(p=>[p.type,p.value]));
 return parts.year+"-"+parts.month+"-"+parts.day;
}
type Group={key:string;eventName:string;eventDate:string;records:StaffingGrid[]};
function groupRecords(records:StaffingGrid[]){
 const groups=new Map<string,Group>();
 for(const record of records){
  const key=gridGroupKey(record);
  let group=groups.get(key);
  if(!group){group={key,eventName:record.eventName,eventDate:record.eventDate,records:[]};groups.set(key,group);}
  group.records.push(record);
 }
 return [...groups.values()].sort((a,b)=>b.eventDate.localeCompare(a.eventDate)||a.eventName.localeCompare(b.eventName));
}
export default function StaffingGridLibrary({initial,owner,unavailable=false}:{initial:StaffingGrid[];owner:boolean;unavailable?:boolean}){
 const [records,setRecords]=useState(initial),[search,setSearch]=useState(""),[dateFilter,setDateFilter]=useState("");
 const [showUpload,setShowUpload]=useState(false),[file,setFile]=useState<File|null>(null),[eventName,setEventName]=useState(""),[eventDate,setEventDate]=useState(today),[title,setTitle]=useState("");
 const [dragging,setDragging]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(unavailable?"Library temporarily unavailable. Refresh to try again.":""),[created,setCreated]=useState<StaffingGrid|null>(null),[removing,setRemoving]=useState("");
 const picker=useRef<HTMLInputElement>(null),uploadForm=useRef<HTMLElement>(null);
 const groups=groupRecords(records),visible=groups.filter(g=>(!dateFilter||g.eventDate===dateFilter)&&(!search.trim()||g.eventName.toLowerCase().includes(search.trim().toLowerCase())||g.records.some(r=>r.title.toLowerCase().includes(search.trim().toLowerCase()))));
 function openUpload(group?:Group){
  setShowUpload(true);setError("");setCreated(null);
  if(group){setEventName(group.eventName);setEventDate(group.eventDate);}
  requestAnimationFrame(()=>uploadForm.current?.scrollIntoView({behavior:"smooth",block:"start"}));
 }
 function choose(next?:File){
  if(!next)return;
  setError("");setCreated(null);
  if(!next.name.toLowerCase().endsWith(".pdf")&&next.type!=="application/pdf"){setError("Choose a PDF file.");setFile(null);return;}
  if(!next.size||next.size>STAFFING_GRID_MAX_BYTES){setError("Choose a PDF under 4 MB.");setFile(null);return;}
  setFile(next);setTitle(next.name.replace(/\.pdf$/i,"").slice(0,120));
 }
 async function upload(event:React.FormEvent){
  event.preventDefault();if(!file||busy)return;
  setBusy(true);setError("");setCreated(null);
  try{
   const body=new FormData();body.append("file",file);body.append("eventName",eventName);body.append("eventDate",eventDate);body.append("title",title);
   const response=await fetch("/api/staffing-grids",{method:"POST",body});
   const result=await response.json().catch(()=>({error:response.status===413?"Choose a PDF under 4 MB.":"Unable to upload. Try again."}));
   if(!response.ok)throw Error(result.error||"Unable to upload. Try again.");
   setRecords(old=>[result.record,...old.filter(r=>r.id!==result.record.id)]);setCreated(result.record);
   setFile(null);setTitle("");setShowUpload(false);setSearch("");setDateFilter("");if(picker.current)picker.current.value="";
   // Refresh the catalog after insertion without discarding the newly uploaded item if a refresh fails.
   const latest=await fetch("/api/staffing-grids",{cache:"no-store"}).catch(()=>null);
   if(latest?.ok){const data=await latest.json().catch(()=>null);if(Array.isArray(data?.records))setRecords(data.records);}
  }catch(err){setError(err instanceof Error?err.message:"Upload failed. Try again.");}
  finally{setBusy(false);}
 }
 async function refresh(){
  if(busy)return;
  setError("");
  try{const res=await fetch("/api/staffing-grids",{cache:"no-store"});const data=await res.json();if(!res.ok)throw Error(data.error);setRecords(data.records);}
  catch{setError("Library temporarily unavailable. Refresh to try again.");}
 }
 async function remove(record:StaffingGrid){
  if(!owner||removing||!confirm("Remove "+record.title+" from the staffing library?"))return;
  setRemoving(record.id);setError("");
  try{
   const response=await fetch("/api/staffing-grids",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:record.id})});
   const data=await response.json();if(!response.ok)throw Error(data.error);
   setRecords(old=>old.filter(r=>r.id!==record.id));if(created?.id===record.id)setCreated(null);
  }catch(err){setError(err instanceof Error?err.message:"Could not remove grid.");}finally{setRemoving("");}
 }
 return <main className="staffing-library">
  <div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
  <a className="back-button persistent-back staffing-back" href="/?section=concessions"><ArrowLeft size={17}/> BACK TO CONCESSIONS</a>
  <header className="staffing-heading"><div className="staffing-heading-icon"><UsersRound size={31} strokeWidth={1.8}/></div><div><span className="staffing-kicker">CONCESSIONS</span><h1>Staffing Grids</h1><p>{groups.length} {groups.length===1?"event":"events"} · {records.length} {records.length===1?"grid":"grids"}</p></div></header>
  <div className="staffing-actions"><button type="button" className="staffing-primary" onClick={()=>openUpload()}><Plus size={20}/> Upload staffing grid</button><button type="button" className="staffing-secondary" onClick={refresh} disabled={busy}>Refresh library</button></div>
  {showUpload&&<section className="staffing-upload" ref={uploadForm}>
   <div className="staffing-section-head"><h2>Upload staffing grid</h2><button type="button" className="staffing-icon-button" aria-label="Close upload" disabled={busy} onClick={()=>setShowUpload(false)}><X size={22}/></button></div>
   <form onSubmit={upload}>
    {groups.length>0&&<label className="staffing-label">Use an existing event (optional)<select value={groups.find(g=>g.eventName===eventName&&g.eventDate===eventDate)?.key||""} disabled={busy} onChange={e=>{const group=groups.find(g=>g.key===e.target.value);if(group){setEventName(group.eventName);setEventDate(group.eventDate);}else{setEventName("");setEventDate(today());}}}><option value="">New event</option>{groups.map(g=><option key={g.key} value={g.key}>{g.eventName} · {g.eventDate}</option>)}</select></label>}
    <div className="staffing-fields"><label className="staffing-label">Event name<input required value={eventName} maxLength={100} placeholder="e.g. Falcons vs. Saints" disabled={busy} onChange={e=>setEventName(e.target.value)}/></label><label className="staffing-label">Event date<input required type="date" value={eventDate} disabled={busy} onChange={e=>setEventDate(e.target.value)}/></label></div>
    <input ref={picker} type="file" accept="application/pdf,.pdf" hidden onChange={e=>choose(e.target.files?.[0])}/>
    <button type="button" disabled={busy} className={"staffing-drop"+(dragging?" is-dragging":"")} onClick={()=>picker.current?.click()} onDragOver={e=>{e.preventDefault();if(!busy)setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);if(!busy)choose(e.dataTransfer.files[0]);}}>
     {file?<FileText size={36}/>:<UploadCloud size={36}/>}<strong>{file?file.name:"Choose or drop PDF"}</strong><span>{file?Math.max(1,Math.round(file.size/1024))+" KB · Tap to choose another file":"Tap to browse files · PDF, up to 4 MB"}</span>
    </button>
    <label className="staffing-label">Grid title (optional)<input value={title} maxLength={120} disabled={busy} placeholder="e.g. Concessions Staffing Grid" onChange={e=>setTitle(e.target.value)}/></label>
    <p className="staffing-upload-note">Uploads can be viewed by anyone with access to Stadium Ops. Only upload documents intended for staff sharing.</p>
    <button className="staffing-primary staffing-submit" type="submit" disabled={!file||busy||!eventName.trim()||!eventDate}>{busy?"Uploading and preparing pages…":"Upload to library"}</button>
   </form>
  </section>}
  {error&&<p className="staffing-alert" role="alert">{error}</p>}
  {created&&<div className="staffing-success" role="status"><CheckCircle2 size={23}/><div><strong>Grid uploaded</strong><span>{created.eventName} · {created.pageCount} pages</span></div><a href={gridLibraryPath+"/"+created.id}>Open grid <ChevronRight size={17}/></a></div>}
  <section className="staffing-filter" aria-label="Filter events"><label className="staffing-search"><Search size={19}/><input aria-label="Search events" placeholder="Search events or grids" value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="staffing-date-filter"><CalendarDays size={19}/><input aria-label="Filter by event date" type="date" value={dateFilter} onChange={e=>setDateFilter(e.target.value)}/></label>{(search||dateFilter)&&<button type="button" className="staffing-secondary" onClick={()=>{setSearch("");setDateFilter("");}}>Clear</button>}</section>
  <div className="staffing-events">{visible.map(group=><article className="staffing-event" key={group.key}>
   <header><div><p>{gridDateLabel(group.eventDate)}</p><h2>{group.eventName}</h2></div><span className="staffing-event-count">{group.records.length} {group.records.length===1?"GRID":"GRIDS"}</span></header>
   <div className="staffing-event-files">{group.records.map(record=><div className="staffing-file-row" key={record.id}>
    <a href={gridLibraryPath+"/"+record.id}><span className="staffing-file-icon"><FileText size={23}/></span><div><strong>{record.title}</strong><span>{record.pageCount} {record.pageCount===1?"page":"pages"} · PDF</span></div><ChevronRight size={22}/></a>
    {owner&&<button className="staffing-icon-button staffing-remove" aria-label={"Remove "+record.title} disabled={removing===record.id} onClick={()=>remove(record)}><Trash2 size={19}/></button>}
   </div>)}</div><button className="staffing-add-to-event" onClick={()=>openUpload(group)}><Plus size={16}/> Add grid to event</button>
  </article>)}</div>
  {!visible.length&&<div className="staffing-empty"><FileText size={35}/><h2>{groups.length?"No matching events":"No staffing grids yet"}</h2><p>{groups.length?"Try a different event name or date.":"Upload the first event's staffing grid to build your library."}</p>{!groups.length&&<button className="staffing-primary" onClick={()=>openUpload()}><Plus size={18}/> Upload first grid</button>}</div>}
 </main>;
}
