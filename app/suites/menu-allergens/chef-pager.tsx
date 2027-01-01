"use client";

import {useRef,useState,type FormEvent} from "react";
import {BellRing,ChevronRight,ChevronDown,Send,Lock} from "lucide-react";
import type {MenuEntry} from "./menu-data";
import styles from "./allergens.module.css";

const API="/api/suites/allergen-chef";
async function call(action:string,body?:unknown){
 const r=await fetch(API+"/"+action,{cache:"no-store",...(body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
 const data=await r.json();
 if(!r.ok)throw new Error(data.error||"Chef paging is unavailable.");
 return data;
}
const message=(e:unknown)=>e instanceof Error?e.message:"Please try again.";

export function ChefPageForm({entry}:{entry:MenuEntry}){
 const [open,setOpen]=useState(false),[suite,setSuite]=useState(""),[notes,setNotes]=useState("");
 const [busy,setBusy]=useState(false),[result,setResult]=useState<"sent"|"error"|null>(null),[error,setError]=useState("");
 const request=useRef<{id:string;key:string}|null>(null),inFlight=useRef(false);
 async function send(e:FormEvent){
  e.preventDefault();if(inFlight.current)return;inFlight.current=true;setBusy(true);setResult(null);setError("");
  try{
   const key=JSON.stringify([entry.id,suite.trim(),notes.trim()]);
   if(request.current?.key!==key)request.current={id:crypto.randomUUID(),key};
   await call("page",{id:request.current.id,itemId:entry.id,suite,notes});
   setResult("sent");request.current=null;setSuite("");setNotes("");
  }catch(e){setResult("error");setError(message(e));if(/page (?:was not sent|could not be sent)/i.test(message(e)))request.current=null;}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <div className={styles.chefForm}>
  <button type="button" className={styles.chefPageButton} aria-expanded={open} onClick={()=>setOpen(v=>!v)} data-ops-tap-nav=""><BellRing size={19}/> <span>Page A Chef</span><small>Demo</small>{open?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
  {open&&<form className={styles.chefFields} onSubmit={send}>
   <label>Suite Number<input value={suite} onChange={e=>{setSuite(e.target.value);setResult(null)}} autoComplete="off" maxLength={16} required placeholder="e.g. 297" disabled={busy}/></label>
   <label>Allergen Question / Notes<textarea value={notes} onChange={e=>{setNotes(e.target.value);setResult(null)}} maxLength={300} required rows={3} placeholder="What does the chef need to confirm? No guest names." disabled={busy}/></label>
   <p className={styles.chefHelp}>Hold service until a chef confirms. For real allergy concerns, contact Culinary directly.</p>
   <button type="submit" className={styles.chefPrimary} disabled={busy||!suite.trim()||!notes.trim()}><Send size={17}/>{busy?"Sending...":"Send Demo Chef Page"}</button>
   {result==="sent"&&<p className={styles.chefSuccess} role="status">Demo page sent. Delivery or a chef response is not guaranteed.</p>}
   {result==="error"&&<p className={styles.chefError} role="alert">{error} Contact Culinary directly if needed.</p>}
  </form>}
 </div>;
}

export function ChefDemoAlerts(){
 return <a href="/suites/menu-allergens/chef-pages" className={styles.chefInboxLink} data-ops-tap-nav="">
  <span className={styles.headingIcon}><BellRing size={23}/></span><span><strong>Chef Pages</strong><small>View Incoming Pages &amp; Demo Alerts</small></span><Lock size={15}/><ChevronRight size={21}/>
 </a>;
}
