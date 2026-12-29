"use client";
import { useEffect,useState } from "react";
import { CalendarDays, FileText } from "lucide-react";
import { type EventPublication, formatEventDate } from "./one-sheet-types";

// Keep stored publication titles unchanged; title-case the dashboard display.
const eventAcronyms = new Set(["NFL", "MLS", "FIFA", "CFP", "SEC", "NCAA", "ACC", "US", "USA", "FC", "AFC", "NFC", "ATL", "MBS", "AM", "PM", "VIP"]);
function titleCaseEvent(title: string) {
  return title.replace(/\p{L}[\p{L}\p{M}']*/gu, word => {
    const upper = word.toUpperCase();
    return eventAcronyms.has(upper) ? upper : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

export default function OneSheetButton() {
  const [publication,setPublication]=useState<EventPublication|null>(null);
  const [status,setStatus]=useState<"loading"|"ready"|"error">("loading");
  useEffect(()=>{
    let active=true;
    const refresh=async()=>{try{const r=await fetch("/api/one-sheet",{cache:"no-store"});if(!r.ok)throw new Error();const data=await r.json();if(active){setPublication(data.publication);setStatus("ready");}}catch{if(active)setStatus("error");}};
    void refresh();window.addEventListener("focus",refresh);const onVisible=()=>{if(document.visibilityState==="visible")void refresh();};document.addEventListener("visibilitychange",onVisible);
    return()=>{active=false;window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",onVisible);};
  },[]);
  return <section className="one-sheet-home" aria-label="Culinary One-Sheet">
    <div className="one-sheet-kicker"><FileText size={16} aria-hidden="true"/> Culinary One-Sheet</div>
    {publication?.events.length?publication.events.map((e,i)=><a className="one-sheet-link" key={publication.version+"-"+i} href={"/document/one-sheet/"+e.page}><CalendarDays size={23} className="one-sheet-calendar" aria-hidden="true"/><div><span>{formatEventDate(e.date)}</span><strong>{titleCaseEvent(e.title)}</strong></div></a>):<div className="one-sheet-placeholder">{status==="loading"?"Loading Event One-Sheet…":status==="error"?"One-Sheet Temporarily Unavailable.":"No Event One-Sheet Published Yet."}</div>}
  </section>;
}
