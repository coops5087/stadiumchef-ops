"use client";
import { useRef, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronRight, CheckCircle2, FileText, LockKeyhole, UploadCloud, Trash2 } from "lucide-react";
import { MAX_PDF_BYTES, formatEventDate, type EventPublication, type EventSheet } from "../one-sheet-types";

export default function OneSheetAdmin({owner,current}: {owner:boolean;current:EventPublication|null}) {
  const [password,setPassword]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [events,setEvents]=useState<EventSheet[]>([]);
  const [pages,setPages]=useState(1);
  const [publication,setPublication]=useState(current);
  const [phase,setPhase]=useState<"idle"|"reading"|"publishing"|"login"|"logout">("idle");
  const [message,setMessage]=useState("");
  const [success,setSuccess]=useState(false);
  const picker=useRef<HTMLInputElement>(null);
  const [calFile,setCalFile]=useState<File|null>(null);
  const [firstMonth,setFirstMonth]=useState("");
  const [calBusy,setCalBusy]=useState(false);
  const [calMessage,setCalMessage]=useState("");
  async function publishCal(e:React.FormEvent){e.preventDefault();if(!calFile)return;setCalBusy(true);setCalMessage("");try{if(calFile.size>MAX_PDF_BYTES)throw new Error("Choose a PDF under 4 MB.");const form=new FormData();form.append("file",calFile);form.append("firstMonth",firstMonth);const result=await call("calendar",form);setCalMessage("Published "+result.months.length+" monthly calendars.");setCalFile(null);}catch(e){setCalMessage((e as Error).message)}finally{setCalBusy(false)}}
  async function call(action:string, data?:FormData|{password:string}) {
    const response=await fetch("/api/one-sheet/owner?action="+action,{method:"POST",headers:data instanceof FormData?undefined:{"Content-Type":"application/json"},body:data instanceof FormData?data:JSON.stringify(data||{})});
    const result=await response.json().catch(()=>({error:response.status===413?"Choose a PDF under 4 MB.":"The operation failed. Try again."}));
    if(!response.ok)throw new Error(result.error||"The operation failed. Try again.");
    return result;
  }
  async function login(e: React.FormEvent) {
    e.preventDefault();setPhase("login");setMessage("");
    try {await call("login",{password});window.location.reload();}
    catch(error){setMessage((error as Error).message);setPhase("idle");}
  }
  async function logout() {
    setPhase("logout");try{await call("logout");window.location.assign("/admin");}catch(error){setMessage((error as Error).message);setPhase("idle");}
  }
  async function select(next?:File) {
    if(!next)return;
    setSuccess(false);setMessage("");setFile(null);setEvents([]);
    if(!next.name.toLowerCase().endsWith(".pdf") || next.size>MAX_PDF_BYTES){setMessage("Choose a PDF under 4 MB.");return;}
    setFile(next);setPhase("reading");
    try {const form=new FormData();form.append("file",next);const r=await call("inspect",form);setPages(r.pages);setEvents(r.events);}
    catch(error){setMessage((error as Error).message);setFile(null);}
    finally{setPhase("idle");}
  }
  function update(index:number, patch:Partial<EventSheet>) {
    setEvents(rows=>rows.map((r,i)=>i===index?{...r,...patch}:r));
  }
  async function publish(e:React.FormEvent) {
    e.preventDefault();if(!file)return;
    setPhase("publishing");setSuccess(false);setMessage("");
    try {const form=new FormData();form.append("file",file);form.append("events",JSON.stringify(events));const r=await call("publish",form);setPublication(r.publication);setSuccess(true);setMessage("Published. Staff can now open the new one-sheet from the dashboard.");setFile(null);setEvents([]);if(picker.current)picker.current.value="";}
    catch(error){setMessage((error as Error).message);}
    finally{setPhase("idle");}
  }
  const busy=phase!=="idle";
  return <main className="one-admin-shell">
    <div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <div className="one-admin-nav"><a href="/admin" className="back-button persistent-back"><ArrowLeft size={17}/> BACK TO ADMIN</a>{owner&&<button className="one-admin-logout" onClick={logout} disabled={busy}>Sign out</button>}</div>
    {!owner?<section className="ops-unlock-card"><div className="ops-tool-icon"><LockKeyhole size={26}/></div><h1>One-Sheet Publisher</h1><p>Owner access only. Enter your private upload password.</p><form onSubmit={login}><label htmlFor="owner-password">Owner password</label><input id="owner-password" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/>{message&&<div role="alert" className="ops-unlock-error">{message}</div>}<button className="ops-launch" disabled={busy}>{busy?"Signing in…":"Sign in"} <ChevronRight size={18}/></button></form></section>:<>
      <section className="one-admin-card">
        <div className="one-admin-heading"><FileText size={26}/><h1>Culinary One-Sheet</h1></div>
        <div className="one-admin-current"><div className="one-admin-label">CURRENTLY PUBLISHED</div>{publication?publication.events.map((event,i)=><div key={i} className="one-current-row"><CalendarDays size={18}/><div><strong>{event.title}</strong><span>{formatEventDate(event.date)}</span></div><a href={"/api/one-sheet/pdf?page="+event.page} target="_blank" rel="noreferrer">View PDF</a></div>):<p>No one-sheet published yet.</p>}</div>
        <form onSubmit={publish}>
          <div className="one-admin-label">UPLOAD NEW ONE-SHEET</div>
          <input type="file" id="one-sheet-file" accept="application/pdf,.pdf" ref={picker} hidden onChange={e=>select(e.target.files?.[0])}/>
          <button type="button" className="one-admin-drop" disabled={busy} onClick={()=>picker.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)select(e.dataTransfer.files[0]);}}><UploadCloud size={32}/><strong>{file?file.name:"Choose a PDF"}</strong><span>{phase==="reading"?"Reading event headers…":"PDF • Up to 4 MB"}</span></button>
          {events.length>0&&<div className="one-edit-events"><h2>Review event labels</h2><p>Confirm the detected game names and dates before publishing. You can edit them or add another event.</p>
            {events.map((event,i)=><div className="one-event-edit" key={i}><label>Event name<input required maxLength={120} value={event.title} onChange={e=>update(i,{title:e.target.value})}/></label><div className="one-edit-row"><label>Event date<input type="date" required value={event.date} onChange={e=>update(i,{date:e.target.value})}/></label><label>PDF page<input required type="number" min={1} max={pages} value={event.page} onChange={e=>update(i,{page:+e.target.value})}/></label>{events.length>1&&<button className="one-remove" type="button" aria-label="Remove event" onClick={()=>setEvents(rows=>rows.filter((_,j)=>j!==i))}><Trash2 size={18}/></button>}</div></div>)}
            <button type="button" className="one-add" disabled={events.length>=30||busy} onClick={()=>setEvents(rows=>[...rows,{title:"",date:"",page:1}])}>+ Add another event</button>
            <button type="submit" className="ops-launch one-publish" disabled={busy}>{phase==="publishing"?"Publishing…":"Publish to Stadium Ops"}<ChevronRight size={18}/></button>
          </div>}
          {message&&<div className={success?"one-admin-success":"ops-unlock-error"} role={success?"status":"alert"}>{success&&<CheckCircle2 size={19}/>}{message}</div>}
        </form>
      </section>
      <section className="one-admin-card calendar-admin"><div className="one-admin-heading"><CalendarDays size={26}/><h1>Event Calendar</h1></div><form onSubmit={publishCal}><label>Calendar PDF (one page per consecutive month)<input type="file" accept=".pdf,application/pdf" required onChange={e=>setCalFile(e.target.files?.[0]||null)}/></label><label>Month on first page<input type="month" value={firstMonth} required onChange={e=>setFirstMonth(e.target.value)}/></label><button className="ops-launch one-publish" disabled={calBusy||!calFile}>{calBusy?"Publishing calendar…":"Publish calendar"}</button>{calMessage&&<p role="status">{calMessage}</p>}</form></section>
    </>}
  </main>;
}
