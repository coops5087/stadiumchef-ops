"use client";
import { useEffect,useState } from "react";
import { CalendarDays, ChevronRight, FileText } from "lucide-react";
import { type EventPublication, formatEventDate } from "./one-sheet-types";

export default function OneSheetButton() {
  const [publication,setPublication]=useState<EventPublication|null>(null);
  const [status,setStatus]=useState<"loading"|"ready"|"error">("loading");
  useEffect(()=>{
    let active=true;
    const refresh=async()=>{try{const r=await fetch("/api/one-sheet",{cache:"no-store"});if(!r.ok)throw new Error();const data=await r.json();if(active){setPublication(data.publication);setStatus("ready");}}catch{if(active)setStatus("error");}};
    void refresh();window.addEventListener("focus",refresh);const onVisible=()=>{if(document.visibilityState==="visible")void refresh();};document.addEventListener("visibilitychange",onVisible);
    return()=>{active=false;window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",onVisible);};
  },[]);
  return <section className="one-sheet-home" aria-label="Culinary one-sheet">
    <div className="one-sheet-kicker"><FileText size={16} aria-hidden="true"/> CULINARY ONE-SHEET</div>
    {publication?.events.length?publication.events.map((e,i)=><a className="one-sheet-link" key={publication.version+"-"+i} href={"/api/one-sheet/pdf?v="+publication.version+"&page="+e.page} target="_blank" rel="noreferrer"><CalendarDays size={23} className="one-sheet-calendar" aria-hidden="true"/><div><span>{formatEventDate(e.date)}</span><strong>{e.title}</strong></div><ChevronRight size={24} className="one-sheet-chevron" aria-hidden="true"/></a>):<div className="one-sheet-placeholder">{status==="loading"?"Loading event one-sheet…":status==="error"?"One-sheet temporarily unavailable.":"No event one-sheet published yet."}</div>}
  </section>;
}
