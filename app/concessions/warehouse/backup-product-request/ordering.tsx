"use client";
import {useRef,useState,type FormEvent} from "react";
import {ArrowLeft,Bell,CheckCircle2,ChevronDown,MapPin,PackagePlus} from "lucide-react";
import {BACKUP_PRODUCTS,BACKUP_LOCATIONS,BACKUP_UNITS,BACKUP_API,backupDate,type BackupReceipt} from "../../../backup-product-types";
import BackupNotifications from "./notifications";
import styles from "./tracker.module.css";

export default function BackupOrdering({initialDate}:{initialDate:string}){
  const [product,setProduct]=useState(""),[location,setLocation]=useState(""),[quantity,setQuantity]=useState(""),[unit,setUnit]=useState("Cases"),[requester,setRequester]=useState(""),[note,setNote]=useState("");
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[receipt,setReceipt]=useState<BackupReceipt|null>(null);
  const inFlight=useRef(false),retry=useRef<{key:string;id:string;date:string}|null>(null),receiptRef=useRef<HTMLDivElement>(null),productRef=useRef<HTMLSelectElement>(null);
  async function submit(event:FormEvent){
    event.preventDefault();if(inFlight.current||!product||!location||!requester.trim()||!(Number(quantity)>0))return;
    inFlight.current=true;setBusy(true);setError("");
    const fields={product,location,quantity:Number(quantity),unit,requester:requester.trim(),note:note.trim()};
    const key=JSON.stringify(fields);
    if(retry.current?.key!==key)retry.current={key,id:crypto.randomUUID(),date:backupDate()||initialDate};
    try{
      const response=await fetch(BACKUP_API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"request",id:retry.current.id,date:retry.current.date,...fields}),cache:"no-store"});
      const data=await response.json().catch(()=>({}));
      if(!response.ok){
        // A rejected stale-date request is safe to retry as a new request today.
        if(response.status===409&&typeof data.error==="string"&&data.error.includes("date has changed"))retry.current=null;
        throw new Error(data.error||"Unable to send the request. Try again.");
      }
      if(!data.receipt||typeof data.receipt.id!=="string")throw new Error("Could not verify your submission. Retry to confirm.");
      setReceipt(data.receipt);retry.current=null;setProduct("");setQuantity("");setNote("");
      requestAnimationFrame(()=>receiptRef.current?.scrollIntoView({behavior:"smooth",block:"center"}));
    }catch(err){setError(err instanceof Error?err.message:"Unable to send. Try again.");}
    finally{inFlight.current=false;setBusy(false);}
  }
  function newRequest(){setReceipt(null);setError("");requestAnimationFrame(()=>productRef.current?.focus());}
  return <main className={styles.shell+" "+styles.orderingShell}>
    <div className={styles.brand}>STADIUM <strong>OPS</strong></div>
    <a className="back-button persistent-back" href="/?section=concessions"><ArrowLeft size={18}/> BACK TO CONCESSIONS</a>
    <header className={styles.header}><div className={styles.headerIcon}><PackagePlus size={30}/></div><div><span className={styles.kicker}>CONCESSIONS / WAREHOUSE</span><h1>Backup Product Request</h1><p className={styles.orderIntro}>Send a product request to the warehouse.</p></div></header>
    {receipt?<div ref={receiptRef} className={styles.receipt} role="status">
      <CheckCircle2 size={37}/>
      <h2>Request sent!</h2><p>The warehouse has received your request.</p>
      <div className={styles.receiptDetail}><strong>{receipt.quantity} {receipt.unit} · {receipt.product}</strong><span><MapPin size={17}/> {receipt.location}</span></div>
      <button type="button" className={styles.primary} onClick={newRequest}><PackagePlus size={19}/> Request another product</button>
    </div>:<section className={styles.formPanel+" "+styles.orderFormPanel}>
      <form className={styles.form} onSubmit={submit}>
        <label>Concession stand<select required value={location} onChange={e=>setLocation(e.target.value)} disabled={busy}><option value="">Select your stand</option>{BACKUP_LOCATIONS.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Product needed<select ref={productRef} required value={product} onChange={e=>setProduct(e.target.value)} disabled={busy}><option value="">Select product</option>{BACKUP_PRODUCTS.map(item=><option key={item}>{item}</option>)}</select></label>
        <div className={styles.formSplit}><label>Quantity<input required type="number" inputMode="decimal" min=".01" max="9999" step=".01" placeholder="0" value={quantity} onChange={e=>setQuantity(e.target.value)} disabled={busy}/></label><label>Unit<select value={unit} onChange={e=>setUnit(e.target.value)} disabled={busy}>{BACKUP_UNITS.map(item=><option key={item}>{item}</option>)}</select></label></div>
        <label>Requested by<input required type="text" autoComplete="name" placeholder="Enter your name" maxLength={80} value={requester} onChange={e=>setRequester(e.target.value)} disabled={busy}/></label>
        <label>Notes (optional)<textarea rows={2} placeholder="Special instructions" maxLength={250} value={note} onChange={e=>setNote(e.target.value)} disabled={busy}/></label>
        {error&&<div className={styles.error} role="alert">{error}</div>}
        <button className={styles.primary} type="submit" disabled={busy||!product||!location||!requester.trim()||!(Number(quantity)>0)}><PackagePlus size={21}/>{busy?"Sending request…":"Send request to warehouse"}</button>
      </form>
    </section>}
    <details className={styles.alertDisclosure}>
      <summary><Bell size={18}/> Phone notifications <ChevronDown size={19}/></summary>
      <BackupNotifications/>
    </details>
  </main>;
}
