"use client";
import {useState,type FormEvent} from "react";
import {LockKeyhole,UnlockKeyhole} from "lucide-react";
import {REGIONAL_API} from "../regional-types";
import s from "./regional.module.css";
export default function Unlock(){
 const [pin,setPin]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function unlock(e:FormEvent){
  e.preventDefault();if(busy||pin.length!==4)return;setBusy(true);setError("");
  try{
   const r=await fetch(REGIONAL_API+"/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"login",pin}),cache:"no-store"});
   const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.error||"Unable to unlock.");window.location.reload();
  }catch(e){setError(e instanceof Error?e.message:"Unable to unlock.");setPin("");setBusy(false);}
 }
 return <section className={s.lockPanel}><span className={s.lockIcon}><LockKeyhole size={34}/></span><h2>Management PIN</h2><p>Enter the regional leadership PIN to continue.</p><form onSubmit={unlock} className={s.form}><label>Four-Digit PIN<input autoComplete="current-password" className={s.pin} type="password" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" required placeholder="••••" value={pin} disabled={busy} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))}/></label>{error&&<p role="alert" className={s.error}>{error}</p>}<button className={s.primary} disabled={busy||pin.length!==4}><UnlockKeyhole size={20}/>{busy?"Unlocking…":"Unlock Regional Leadership Corner"}</button></form></section>;
}
