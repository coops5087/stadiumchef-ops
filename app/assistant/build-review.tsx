"use client";

import {useEffect,useRef,useState,type FormEvent} from "react";
import {BellRing,CalendarDays,CheckCircle2,LoaderCircle,X,ChevronRight} from "lucide-react";
import type {BuildDraft,BuildReceipt} from "./build-command";
import {backupDateLabel} from "../backup-product-types";
import s from "./assistant.module.css";

type Props={draft:BuildDraft;onBusy:(busy:boolean)=>void;onCancel:()=>void;onSent:(receipt:BuildReceipt)=>void;onLocked:()=>void};
export default function BuildReview({draft,onBusy,onCancel,onSent,onLocked}:Props){
 const [itemId,setItemId]=useState(draft.itemId),[quantity,setQuantity]=useState(draft.quantity),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[finished,setFinished]=useState(false),[uncertain,setUncertain]=useState(false);
 const panel=useRef<HTMLElement>(null),request=useRef<AbortController|null>(null),inFlight=useRef(false);
 useEffect(()=>{const frame=requestAnimationFrame(()=>panel.current?.scrollIntoView({block:"start",behavior:"instant"}));return()=>{cancelAnimationFrame(frame);request.current?.abort();};},[]);
 const item=draft.menu.find(i=>i.id===itemId),count=Number(quantity),valid=!!item&&!item.readyAt&&Number.isInteger(count)&&count>=1&&count<=99999;
 async function send(e:FormEvent){
  e.preventDefault();if(inFlight.current||finished||!valid)return;
  inFlight.current=true;setBusy(true);onBusy(true);setNotice("");
  const controller=new AbortController();request.current=controller;const timer=setTimeout(()=>controller.abort(),100000);
  try{
   const r=await fetch("/api/assistant/build-alert",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ticket:draft.ticket,itemId,quantity:count,confirm:true}),cache:"no-store",signal:controller.signal});
   const data=await r.json().catch(()=>null);
   if(r.status===401){onLocked();return;}
   if(!r.ok){
    setFinished(true);setUncertain(!data||data.uncertain===true);
    setNotice(typeof data?.error==="string"?data.error:"Could not verify the alert. Check Game Day Builds before sending again.");return;
   }
   if(data?.kind==="already-ready"){setFinished(true);setNotice(data.message);return;}
   if(data?.kind!=="sent"||data.receipt?.event?.id!==draft.event.id||data.receipt?.item?.id!==itemId||data.receipt?.quantity!==count||!data.receipt.delivery)throw Error("Unverified");
   onSent(data.receipt);
  }catch{
   setFinished(true);setUncertain(true);setNotice("The alert result could not be verified. Check the existing tracker before sending another alert.");
  }finally{clearTimeout(timer);request.current=null;inFlight.current=false;setBusy(false);onBusy(false);}
 }
 return <article ref={panel} className={`${s.result} ${s.warehouseReview}`} aria-label="Review game day build alert">
  <div className={s.warehouseHeading}><div className={s.warehouseIcon}><BellRing size={25}/></div><div><h2>Review Game Day Build Alert</h2><p>{uncertain?"Result Not Verified":finished?"Review Result":"Not Sent Yet"}</p></div></div>
  <div className={s.warehouseEvent}><CalendarDays size={20}/><div><strong>{draft.event.name}</strong><small>{backupDateLabel(draft.event.date)}</small></div><span>Open Event</span></div>
  <p className={s.reviewHint}>Confirm one completed batch. This updates Suites Game Day Builds and sends its usual alert to registered devices.</p>
  <form className={`${s.form} ${s.warehouseForm}`} onSubmit={send}>
   <label htmlFor="voice-build-item">Food Item</label>
   <select id="voice-build-item" required value={itemId} onChange={e=>setItemId(e.target.value)} disabled={busy||finished}>
    <option value="">Choose Menu Item</option>{draft.menu.map(i=><option key={i.id} value={i.id}>{i.name}{i.readyAt?" (Already Ready)":""}</option>)}
   </select>
   {item?.readyAt&&<p className={s.buildAlready}>Already marked ready{item.quantity!=null?" · Qty "+item.quantity:""}. Clear this batch in Chef Controls before sending another alert.</p>}
   <label htmlFor="voice-build-quantity">Quantity Ready</label>
   <input id="voice-build-quantity" type="number" inputMode="numeric" required min="1" max="99999" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)} disabled={busy||finished} placeholder="Enter Quantity"/>
   <div className={s.buildPreview}><div><BellRing size={17}/><strong>Notification Preview</strong></div><b>Suites Food Ready</b><p>{item&&count>0&&Number.isInteger(count)?`Qty ${count} — ${item.name} is ready!`:"Choose a menu item and quantity."}</p></div>
   {notice&&<div className={s.error} role="alert">{notice}</div>}
   {(notice||item?.readyAt)&&<a className={s.warehouseCheck} href="/game-day-builds">View Game Day Builds <ChevronRight size={16}/></a>}
   {!finished&&<button className={s.primary} disabled={!valid||busy} type="submit">{busy?<><LoaderCircle size={20} className={s.spin}/> Sending Alert…</>:<><CheckCircle2 size={20}/> Confirm & Send Food-Ready Alert</>}</button>}
   <button className={s.warehouseCancel} type="button" disabled={busy} onClick={onCancel}><X size={17}/>{finished?"Close Draft":"Cancel Alert"}</button>
  </form>
 </article>;
}
