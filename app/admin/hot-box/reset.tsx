"use client";
import { useEffect,useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, Truck } from "lucide-react";
type EventSummary={id:number;name:string;started_at:string|null;trips:number;delivered:number;outstanding:number};

export default function HotBoxReset(){
  const [current,setCurrent]=useState<EventSummary|null>(null);
  const [name,setName]=useState("");
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  async function refresh(){
    setLoading(true);setError("");setConfirm(false);
    try{
      const r=await fetch("/api/admin/hot-box",{cache:"no-store"});if(r.status===401){window.location.assign("/admin");return;}
      const j=await r.json();if(!r.ok)throw new Error(j.error);setCurrent(j.current);
    }catch(e){setCurrent(null);setError(e instanceof Error?e.message:"Unable to connect.");}
    finally{setLoading(false)}
  }
  useEffect(()=>{void refresh()},[]);
  async function reset(e:React.FormEvent){
    e.preventDefault();if(!current||!confirm||busy)return;
    if(!window.confirm("Start "+name.trim()+"? All 50 hot boxes will be reset. The current event and its trip history will be archived."))return;
    setBusy(true);setError("");setSuccess("");
    try{
      const r=await fetch("/api/admin/hot-box",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:name.trim(),eventId:current.id,confirm:true})});
      if(r.status===401){window.location.assign("/admin");return;}
      const j=await r.json();if(!r.ok)throw new Error(j.error);
      setCurrent({...j.event,trips:0,delivered:0,outstanding:0});setName("");setConfirm(false);setSuccess("New event started. All 50 hot boxes are ready.");
    }catch(e){setError(e instanceof Error?e.message:"Reset could not be confirmed.");setConfirm(false);}
    finally{setBusy(false)}
  }
  return <main className="one-admin-shell sc-admin-shell">
    <div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <div className="one-admin-nav"><a href="/admin" className="back-button persistent-back"><ArrowLeft size={17}/> BACK TO ADMIN</a></div>
    <section className="one-admin-card sc-reset-card">
      <div className="one-admin-heading"><Truck size={27}/><h1>Hot Box Tracker</h1></div>
      <div className="sc-current-event">
        <div className="sc-current-head"><span className="one-admin-label">CURRENT EVENT</span><button type="button" className="one-admin-logout sc-refresh" onClick={refresh} disabled={loading||busy} aria-label="Refresh current event"><RefreshCw size={17}/></button></div>
        {loading?<p>Loading tracker…</p>:current?<><h2>{current.name}</h2><div className="sc-event-stats"><div><strong>{current.trips}</strong><span>Trips</span></div><div><strong>{current.delivered}</strong><span>Delivered</span></div><div><strong>{current.outstanding}</strong><span>Outstanding</span></div></div></>:<p>Current event unavailable.</p>}
      </div>
      <form onSubmit={reset} className="sc-reset-form">
        <h2>Reset for a new event</h2>
        <label htmlFor="event-name">New event name</label>
        <input id="event-name" required minLength={2} maxLength={40} value={name} placeholder="e.g. Falcons vs Saints" onChange={e=>{setName(e.target.value);setConfirm(false)}}/>
        <div className="sc-reset-warning">All 50 hot boxes will reset. Previous event history, including unfinished trips, will be archived.</div>
        <label className="sc-confirm"><input type="checkbox" checked={confirm} disabled={busy||loading||!current} onChange={e=>setConfirm(e.target.checked)}/> I confirm the current event is finished.</label>
        <button type="submit" disabled={!current||loading||busy||!confirm||name.trim().length<2} className="ops-launch sc-reset-button"><RefreshCw size={18}/>{busy?"Starting event…":"Reset & Start New Event"}</button>
      </form>
      {error&&<div className="ops-unlock-error" role="alert">{error}</div>}
      {success&&<div className="one-admin-success" role="status"><CheckCircle2 size={19}/>{success}</div>}
    </section>
  </main>;
}
