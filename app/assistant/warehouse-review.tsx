"use client";

import {useState,useRef,useEffect,type FormEvent} from "react";
import {CalendarDays,PackagePlus,LoaderCircle,CheckCircle2,ChevronRight,X} from "lucide-react";
import {BACKUP_API,BACKUP_PRODUCTS,BACKUP_LOCATIONS,BACKUP_UNITS,BACKUP_FULFILLMENT_PATH,backupDateLabel,type BackupReceipt} from "../backup-product-types";
import {parseBackupCreate} from "../backup-product-model";
import type {WarehouseDraft,WarehouseFields} from "./warehouse-command";
import s from "./assistant.module.css";

type Props={draft:WarehouseDraft;lastRequester:string;onBusy:(busy:boolean)=>void;onCancel:()=>void;onSent:(receipt:BackupReceipt,fields:WarehouseFields)=>void};
export default function WarehouseReview({draft,lastRequester,onBusy,onCancel,onSent}:Props){
 const [fields,setFields]=useState<WarehouseFields>({...draft.fields,requester:draft.fields.requester||lastRequester});
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[uncertain,setUncertain]=useState(false),[eventRejected,setEventRejected]=useState(false);
 const inFlight=useRef(false),frozen=useRef<ReturnType<typeof parseBackupCreate>|null>(null),controller=useRef<AbortController|null>(null),panel=useRef<HTMLElement>(null);
 useEffect(()=>{const frame=requestAnimationFrame(()=>panel.current?.scrollIntoView({block:"start",behavior:"instant"}));return()=>{cancelAnimationFrame(frame);controller.current?.abort();};},[]);
 const disabled=busy||uncertain||eventRejected;
 const valid=!!fields.product&&!!fields.location&&!!fields.unit&&!!fields.requester.trim()&&Number(fields.quantity)>0&&Number(fields.quantity)<=9999&&Math.abs(Number(fields.quantity)*100-Math.round(Number(fields.quantity)*100))<.000001;
 function edit<K extends keyof WarehouseFields>(key:K,value:WarehouseFields[K]){if(!disabled){setFields(f=>({...f,[key]:value}));setError("");}}
 async function submit(e:FormEvent){
  e.preventDefault();if(inFlight.current||eventRejected||(!frozen.current&&!valid))return;
  let input;try{input=frozen.current??parseBackupCreate({id:draft.id,eventId:draft.event.id,date:draft.event.date,...fields,quantity:Number(fields.quantity)});}catch(err){setError(err instanceof Error?err.message:"Review the request fields.");return;}
  // Keep the identical UUID, event and payload on an uncertain network retry.
  // This is the existing Warehouse request endpoint and idempotent event ledger.
  frozen.current=input;inFlight.current=true;setBusy(true);onBusy(true);setError("");
  const abort=new AbortController();controller.current=abort;const timer=setTimeout(()=>abort.abort(),65000);
  try{
   const r=await fetch(BACKUP_API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"request",...input}),cache:"no-store",signal:abort.signal});
   const data=await r.json().catch(()=>({}));
   if(!r.ok){
    const message=typeof data.error==="string"?data.error:"Unable to send the request.";
    if(r.status===409&&/event (?:has changed|is closed)|refresh.*open event|already exists/i.test(message)){
     setEventRejected(true);setUncertain(false);setError(message+" Close this draft and prepare a new request for the current open event.");return;
    }
    if(r.status>=400&&r.status<500&&r.status!==409){
     // If an earlier attempt was not verified, keep its payload locked until verified.
     if(!uncertain){frozen.current=null;setUncertain(false);}setError(message);return;
    }
    setUncertain(true);setError(message+" Retry this same request to verify it without creating a duplicate.");return;
   }
   const receipt=data.receipt as BackupReceipt|undefined;
   if(!receipt||receipt.id!==input.id||receipt.eventId!==input.eventId||receipt.date!==input.date||receipt.product!==input.product||receipt.location!==input.location||receipt.quantity!==input.quantity||receipt.unit!==input.unit||typeof receipt.requestedAt!=="string")throw Error("Could not verify the request receipt.");
   onSent(receipt,{product:input.product,location:input.location,quantity:String(input.quantity),unit:input.unit,requester:input.requester,note:input.note});
  }catch{setUncertain(true);setError("The submission could not be verified. Tap Retry Same Request to confirm without sending a duplicate.");}
  finally{clearTimeout(timer);controller.current=null;inFlight.current=false;setBusy(false);onBusy(false);}
 }
 return <article ref={panel} className={`${s.result} ${s.warehouseReview}`} aria-label="Review warehouse request">
  <div className={s.warehouseHeading}><div className={s.warehouseIcon}><PackagePlus size={25}/></div><div><h2>Review Warehouse Request</h2><p>{uncertain?"Submission Not Verified":eventRejected?"Event Changed":"Not Sent Yet"}</p></div></div>
  <div className={s.warehouseEvent}><CalendarDays size={20}/><div><strong>{draft.event.name}</strong><small>{backupDateLabel(draft.event.date)}</small></div><span>Open Event</span></div>
  <p className={s.reviewHint}>{draft.ambiguous?"More than one product, quantity or stand was heard. Choose one request below.":"Check the recognized details and fill in anything missing."}</p>
  <form className={`${s.form} ${s.warehouseForm}`} onSubmit={submit}>
   <label htmlFor="voice-wh-location">Concession Stand</label><select id="voice-wh-location" required value={fields.location} onChange={e=>edit("location",e.target.value)} disabled={disabled}><option value="">Choose Stand</option>{BACKUP_LOCATIONS.map(l=><option key={l}>{l}</option>)}</select>
   <label htmlFor="voice-wh-product">Product Needed</label><select id="voice-wh-product" required value={fields.product} onChange={e=>edit("product",e.target.value)} disabled={disabled}><option value="">Choose Product</option>{BACKUP_PRODUCTS.map(p=><option key={p}>{p}</option>)}</select>
   <div className={s.warehouseSplit}><div><label htmlFor="voice-wh-quantity">Quantity</label><input id="voice-wh-quantity" required type="number" inputMode="decimal" min=".01" max="9999" step=".01" placeholder="0" value={fields.quantity} onChange={e=>edit("quantity",e.target.value)} disabled={disabled}/></div><div><label htmlFor="voice-wh-unit">Unit</label><select id="voice-wh-unit" required value={fields.unit} onChange={e=>edit("unit",e.target.value)} disabled={disabled}><option value="">Choose Unit</option>{BACKUP_UNITS.map(u=><option key={u}>{u}</option>)}</select></div></div>
   <label htmlFor="voice-wh-requester">Requested By</label><input id="voice-wh-requester" required type="text" autoComplete="name" placeholder="Your name" maxLength={80} value={fields.requester} onChange={e=>edit("requester",e.target.value)} disabled={disabled}/>
   <label htmlFor="voice-wh-note">Notes (Optional)</label><textarea id="voice-wh-note" rows={2} maxLength={250} placeholder="Special instructions" value={fields.note} onChange={e=>edit("note",e.target.value)} disabled={disabled}/>
   {error&&<div className={s.error} role="alert">{error}</div>}
   {uncertain&&<a className={s.warehouseCheck} href={BACKUP_FULFILLMENT_PATH}>Check the Warehouse Tracker <ChevronRight size={16}/></a>}
   <button className={s.primary} type="submit" disabled={busy||eventRejected||(!valid&&!uncertain)}>{busy?<><LoaderCircle size={20} className={s.spin}/> Sending…</>:<><CheckCircle2 size={20}/>{uncertain?"Retry Same Request":"Confirm & Send To Warehouse"}</>}</button>
   <button className={s.warehouseCancel} type="button" onClick={()=>{if(!uncertain||window.confirm("The request may already have been saved. Check the tracker before sending it again. Close this draft?"))onCancel();}} disabled={busy}><X size={17}/> {uncertain?"Close Draft":"Cancel Request"}</button>
  </form>
 </article>;
}
