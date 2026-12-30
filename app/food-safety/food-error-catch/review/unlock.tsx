"use client";
import {useState,type FormEvent} from "react";
import {LockKeyhole,UnlockKeyhole} from "lucide-react";
import {FOOD_CATCH_API} from "../../../food-error-catch-types";
import s from "../../../maintenance/maintenance.module.css";
export default function Unlock(){
 const [pin,setPin]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function unlock(e:FormEvent){
  e.preventDefault();if(busy||pin.length!==4)return;setBusy(true);setError("");
  try{
   const r=await fetch(FOOD_CATCH_API+"/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"login",pin}),cache:"no-store"});
   const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.error||"Unable to unlock.");
   window.location.reload();
  }catch(e){setError(e instanceof Error?e.message:"Unable to unlock.");setPin("");setBusy(false);}
 }
 return <section className={s.lockPanel}><LockKeyhole size={42}/><h2>Management PIN</h2>
  <form className={s.form} onSubmit={unlock}>
   <label>Enter four-digit PIN<input className={s.pin} type="password" inputMode="numeric" autoComplete="current-password" maxLength={4} pattern="[0-9]{4}" required value={pin} placeholder="••••" disabled={busy} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))}/></label>
   {error&&<p className={s.error} role="alert">{error}</p>}
   <button className={s.primary} type="submit" disabled={busy||pin.length!==4}><UnlockKeyhole size={20}/>{busy?"Unlocking…":"Unlock"}</button>
  </form>
 </section>;
}
