"use client";
import {useState,type FormEvent} from "react";
import {ArrowLeft,LockKeyhole,UnlockKeyhole} from "lucide-react";
import {BACKUP_API} from "../../../../backup-product-types";
import styles from "../tracker.module.css";
export default function FulfillmentUnlock(){
  const [pin,setPin]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function unlock(event:FormEvent){
    event.preventDefault();if(busy||!/^\d{4}$/.test(pin))return;
    setBusy(true);setError("");
    try{
      const response=await fetch(BACKUP_API+"/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"login",pin}),cache:"no-store"});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"Unable to unlock.");
      setPin("");window.location.reload();
    }catch(err){setPin("");setError(err instanceof Error?err.message:"Unable to unlock. Try again.");setBusy(false);}
  }
  return <main className={styles.shell}>
    <div className={styles.brand}>STADIUM <strong>OPS</strong></div>
    <a className="back-button persistent-back" href="/?section=concessions"><ArrowLeft size={18}/> BACK TO CONCESSIONS</a>
    <div className={styles.lockPanel}>
      <span className={styles.lockIcon}><LockKeyhole size={34}/></span>
      <span className={styles.kicker}>CONCESSIONS / WAREHOUSE</span>
      <h1>Backup Product Fulfillment</h1>
      <p>Enter the fulfillment PIN to view and manage warehouse requests.</p>
      <form className={styles.form} onSubmit={unlock}>
        <label>Fulfillment PIN<input type="password" inputMode="numeric" autoComplete="current-password" maxLength={4} pattern="[0-9]{4}" value={pin} placeholder="••••" required disabled={busy} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} className={styles.pinInput}/></label>
        {error&&<p className={styles.error} role="alert">{error}</p>}
        <button className={styles.primary} type="submit" disabled={busy||pin.length!==4}><UnlockKeyhole size={18}/>{busy?"Unlocking…":"Unlock fulfillment"}</button>
      </form>
    </div>
  </main>;
}
