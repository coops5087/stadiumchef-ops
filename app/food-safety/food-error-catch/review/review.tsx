"use client";
import {useCallback,useEffect,useState} from "react";
import {Search,RefreshCw,LockKeyhole,ShieldCheck,MapPin,UserRound,ImageIcon,ChevronDown,ChevronRight} from "lucide-react";
import {FOOD_CATCH_API,catchRef,catchStamp,type FoodCatch} from "../../../food-error-catch-types";
import s from "../../../maintenance/maintenance.module.css";
import styles from "../catch.module.css";
function CatchCard({report}:{report:FoodCatch}){
 const [photoOpen,setPhotoOpen]=useState(false),[photoError,setPhotoError]=useState(false);
 return <article className={styles.catchCard}>
  <div className={styles.cardTop}><div><small>{catchRef(report.id)}</small><h3 className={s.location}><MapPin size={19}/>{report.location}</h3></div><ShieldCheck size={27} aria-hidden="true"/></div>
  <p className={styles.found}><UserRound size={17}/> <strong>{report.name}</strong></p>
  <time dateTime={report.createdAt}>{catchStamp(report.createdAt)}</time>
  <p className={s.description}>{report.description}</p>
  {report.photo&&<>
   <button className={s.secondary+" "+styles.photoButton} aria-expanded={photoOpen} onClick={()=>{setPhotoOpen(!photoOpen);setPhotoError(false);}}><ImageIcon size={19}/><span>{photoOpen?"Hide Photo":"View Photo"}</span>{photoOpen?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
   {photoOpen&&<div className={s.photoView}>{photoError?<p className={styles.photoError}>Photo could not be loaded. Close and reopen to retry.</p>:<img src={FOOD_CATCH_API+"/photo?id="+encodeURIComponent(report.id)} alt={"Food error caught at "+report.location} onError={()=>setPhotoError(true)}/>}</div>}
  </>}
 </article>;
}
export default function Review(){
 const [reports,setReports]=useState<FoodCatch[]>([]),[query,setQuery]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState(""),[logoutBusy,setLogoutBusy]=useState(false);
 const refresh=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const r=await fetch(FOOD_CATCH_API,{cache:"no-store"});
   if(r.status===401){setReports([]);window.location.reload();return;}
   const data=await r.json().catch(()=>({}));if(!r.ok||!Array.isArray(data.records))throw Error(data.error||"Unable to load reports.");
   setReports(data.records);
  }catch(e){setError(e instanceof Error?e.message:"Unable to load reports.");}finally{setLoading(false);}
 },[]);
 useEffect(()=>{void refresh();},[refresh]);
 async function logout(){
  setLogoutBusy(true);setError("");
  try{const r=await fetch(FOOD_CATCH_API+"/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});if(!r.ok)throw Error("Unable to lock review.");setReports([]);window.location.reload();}
  catch(e){setError(e instanceof Error?e.message:"Unable to lock review.");setLogoutBusy(false);}
 }
 const q=query.trim().toLowerCase();
 const visible=reports.filter(r=>!q||[r.name,r.location,r.description,catchRef(r.id)].some(v=>v.toLowerCase().includes(q)));
 return <>
  <div className={s.sync}><span>{loading?"Loading reports…":reports.length+" Total Catches"}</span><button className={s.secondary} disabled={loading} onClick={refresh}><RefreshCw size={16}/> Refresh</button><button className={s.secondary} disabled={logoutBusy} onClick={logout}><LockKeyhole size={16}/> Lock</button></div>
  <div className={s.filterPanel}><label><Search size={18}/> Search Catches<input type="search" placeholder="Name, location or description" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
  {error&&<p className={s.error} role="alert">{error}</p>}
  <div className={styles.reviewCount}><h2>Food Error Catches</h2><span>{visible.length} Reports</span></div>
  {!loading&&!error&&!visible.length&&<p className={s.empty}>{query?"No Matching Catches":"No Catches Reported Yet"}</p>}
  <section className={s.queue} aria-label="Submitted food error catches">{visible.map(report=><CatchCard key={report.id} report={report}/>)}</section>
 </>;
}
