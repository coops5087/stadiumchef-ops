"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,Building2,Camera,Check,CheckCircle2,ClipboardCheck,ChevronDown,ChevronRight,ClipboardList,Clock3,Download,FileText,Folder,Globe2,ImagePlus,LockKeyhole,Mail,MapPin,Plus,Search,Send,UtensilsCrossed,UserRound,X,Pencil,RefreshCw} from "lucide-react";
import {ACTIVE_ACCOUNT,REGIONAL_ACCOUNTS,REGIONAL_API,MAX_TASTINGS,regionalDate,regionalStamp,regionalPhotoUrl,visitRef,type Tasting,type Visit,type VisitSummary} from "../regional-types";
import {preparePhoto} from "./prepare-photo";
import {accountId,ipoePath} from "../ipoe-model";
import s from "./regional.module.css";
type Screen="accounts"|"account"|"visits"|"new"|"visit";
type Summary=Omit<VisitSummary,"search">;
const emptyItem=()=>({id:"",food:"",location:"",taster:"",notes:"",photo:false});
const errorMessage=(error:unknown)=>error instanceof Error?error.message:"Something went wrong. Please retry.";
function visitTitle(v:{title:string;createdAt:string}){return v.title||"Visit · "+regionalDate(v.createdAt);}
async function api(endpoint:string,options?:RequestInit){
 const r=await fetch(REGIONAL_API+endpoint,{...options,cache:"no-store"});const body=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(body.error||"Unable to complete the request. Please retry.");
 return body;
}
function visitsQuery(id?:string){return "/visits?account="+ACTIVE_ACCOUNT+(id?"&id="+encodeURIComponent(id):"");}
function postVisit(action:string,fields:Record<string,unknown>){return api("/visits",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,account:ACTIVE_ACCOUNT,...fields})});}
function TastingCard({item,visit,index,onEdit}:{item:Tasting;visit:Visit;index:number;onEdit?:()=>void}){
 return <article className={s.tastingCard}>
  <div className={s.tastingTop}><span className={s.itemNumber}>{String(index+1).padStart(2,"0")}</span><div><h3>{item.food}</h3><p><MapPin size={14}/>{item.location}</p></div>{onEdit&&<button type="button" className={s.iconButton} aria-label={"Edit "+item.food} onClick={onEdit}><Pencil size={18}/></button>}</div>
  <div className={s.tastingDetails}>{item.photo&&<a className={s.thumbnail} href={regionalPhotoUrl(visit.id,item.id)} target="_blank" rel="noreferrer"><img loading="lazy" src={regionalPhotoUrl(visit.id,item.id)} alt={item.food+" tasting photo"}/></a>}<div><p className={s.taster}><UserRound size={15}/>{item.taster}</p>{item.notes?<p className={s.notes}>{item.notes}</p>:<p className={s.muted}>No notes added.</p>}<small>{regionalStamp(item.createdAt)}</small></div></div>
 </article>;
}
function ReportActions({visit}:{visit:Visit}){
 const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[progress,setProgress]=useState(""),[error,setError]=useState("");
 const inFlight=useRef(false);
 async function prepare(){
  if(inFlight.current)return;inFlight.current=true;setBusy(true);setError("");setProgress("Preparing report…");
  try{const {buildVisitPdf}=await import("./report-pdf");setFile(await buildVisitPdf(visit,(done,total)=>setProgress("Preparing tasting "+done+" of "+total+"…")));}
  catch(e){setError(errorMessage(e));}finally{inFlight.current=false;setBusy(false);}
 }
 function download(){
  if(!file)return;const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 async function share(){
  if(!file)return;setError("");
  const subject="Taste of Game Day — "+(visit.title||regionalDate(visit.createdAt));
  try{
   if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:subject,text:"Taste of Game Day visit report — Mercedes-Benz Stadium"});return;}
   download();
   const body=["Taste of Game Day — Mercedes-Benz Stadium",visit.title||regionalDate(visit.createdAt),visit.items.length+" tastings documented.","Please attach the downloaded PDF report with tasting notes and photos."].join("\n");
   window.location.href="mailto:?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);
  }catch(e){if(e instanceof Error&&e.name==="AbortError")return;setError("Sharing is unavailable on this device. Download the PDF and attach it to your email.");}
 }
 return <section className={s.reportPanel}>
  <div className={s.reportHeading}><span className={s.reportIcon}><FileText size={27}/></span><div><h2>Visit Report</h2><p>Full tasting notes and photos, professionally formatted.</p></div></div>
  {!file?<button className={s.primary} disabled={busy} onClick={prepare}><FileText size={19}/>{busy?progress:"Prepare Visit Report"}</button>:<div className={s.actions}><button className={s.primary} onClick={share}><Mail size={19}/> Email / Share PDF</button><button className={s.secondary} onClick={download}><Download size={19}/> Download PDF</button></div>}
  {file&&<p className={s.muted}>Choose Mail or Outlook from your phone’s share menu. On a computer, attach the downloaded PDF to your email.</p>}
  {error&&<p className={s.error} role="alert">{error}</p>}
 </section>;
}
export default function RegionalWorkspace({initialAccount}:{initialAccount?:string}){
 const startingAccount=REGIONAL_ACCOUNTS.find(a=>a.id===initialAccount);
 const [selectedAccount,setSelectedAccount]=useState<(typeof REGIONAL_ACCOUNTS)[number]>(startingAccount||REGIONAL_ACCOUNTS[0]);
 const [screen,setScreen]=useState<Screen>(startingAccount?"account":"accounts"),[visit,setVisit]=useState<Visit|null>(null),[list,setList]=useState<Summary[]>([]),[cursor,setCursor]=useState<string|null>(null);
 const [query,setQuery]=useState(""),[activeQuery,setActiveQuery]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [title,setTitle]=useState(""),[lead,setLead]=useState(""),[item,setItem]=useState(emptyItem),[photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(""),[removePhoto,setRemovePhoto]=useState(false),[preparing,setPreparing]=useState(false),[dropdown,setDropdown]=useState(false),[confirm,setConfirm]=useState(false);
 const [historyFoods,setHistoryFoods]=useState<string[]>([]);
 const newId=useRef(""),requesting=useRef(false),camera=useRef<HTMLInputElement>(null),picker=useRef<HTMLInputElement>(null),formRef=useRef<HTMLElement>(null);
 const dirty=!!(item.id||item.food||item.location||item.notes||photo||removePhoto);
 // Taster is carried over after a save for efficiency; it alone is not an unsaved item.
 useEffect(()=>{if(!photo){setPreview("");return;}const url=URL.createObjectURL(photo);setPreview(url);return()=>URL.revokeObjectURL(url);},[photo]);
 useEffect(()=>{if(!dirty&&!preparing)return;const guard=(e:BeforeUnloadEvent)=>{e.preventDefault();};window.addEventListener("beforeunload",guard);return()=>window.removeEventListener("beforeunload",guard);},[dirty,preparing]);
 function clearItem(taster=""){setItem({...emptyItem(),taster});setPhoto(null);setRemovePhoto(false);setDropdown(false);setConfirm(false);if(camera.current)camera.current.value="";if(picker.current)picker.current.value="";}
 function go(next:Screen){setScreen(next);setError("");setNotice("");setConfirm(false);window.scrollTo({top:0,behavior:"instant"});}
 function back(){
  if(busy||preparing)return;
  if(screen==="visit"&&dirty&&!window.confirm("Leave without saving this tasting? Previously saved tastings will be kept."))return;
  if(screen==="visit"){clearItem();setVisit(null);go("visits");void loadVisits("",false);}
  else if(screen==="new"){newId.current="";go("visits");}
  else if(screen==="visits")go("account");
  else if(screen==="account")go("accounts");
  else window.location.assign("/");
 }
 async function lock(){
  if(dirty&&!window.confirm("Lock Regional Leadership Corner? Any unsaved tasting will be discarded."))return;
  try{await api("/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});window.location.reload();}catch(e){setError(errorMessage(e));}
 }
 async function loadVisits(q=activeQuery,append=false){
  if(requesting.current)return;requesting.current=true;setBusy(true);setError("");
  try{
   const params=new URLSearchParams({account:ACTIVE_ACCOUNT});if(q)params.set("q",q);if(append&&cursor)params.set("cursor",cursor);
   const data=await api("/visits?"+params.toString());const rows=data.visits as Summary[];
   setList(old=>append?[...old,...rows.filter(v=>!old.some(o=>o.id===v.id))]:rows);setCursor(data.cursor||null);setActiveQuery(q);setHistoryFoods(old=>[...new Set([...old,...rows.flatMap(v=>v.foods)])].slice(0,300));
  }catch(e){setError(errorMessage(e));}finally{requesting.current=false;setBusy(false);}
 }
 function openVisits(){go("visits");setQuery("");setActiveQuery("");setList([]);setCursor(null);void loadVisits("",false);}
 async function openVisit(id:string){
  if(requesting.current)return;requesting.current=true;setBusy(true);setError("");
  try{const data=await api(visitsQuery(id));setVisit(data.visit);clearItem(data.visit.items.at(-1)?.taster||"");go("visit");}
  catch(e){setError(errorMessage(e));}finally{requesting.current=false;setBusy(false);}
 }
 async function newVisit(e:FormEvent){
  e.preventDefault();if(requesting.current)return;requesting.current=true;setBusy(true);setError("");
  try{
   if(!newId.current)newId.current=String(9999999999999-Date.now()).padStart(13,"0")+"-"+crypto.randomUUID();
   const data=await postVisit("create",{id:newId.current,title,lead});setVisit(data.visit);clearItem(lead);newId.current="";go("visit");
  }catch(e){setError(errorMessage(e));}finally{requesting.current=false;setBusy(false);}
 }
 async function choosePhoto(f?:File){
  if(!f||preparing||busy)return;setPreparing(true);setError("");
  try{setPhoto(await preparePhoto(f));setRemovePhoto(false);}catch(e){setError(errorMessage(e));}
  finally{setPreparing(false);if(camera.current)camera.current.value="";if(picker.current)picker.current.value="";}
 }
 function edit(item:Tasting){
  if(busy||preparing)return;
  if(dirty&&!window.confirm("Replace the unsaved tasting with this saved tasting?"))return;
  setItem({id:item.id,food:item.food,location:item.location,taster:item.taster,notes:item.notes,photo:item.photo});setPhoto(null);setRemovePhoto(false);setDropdown(false);setNotice("");setError("");formRef.current?.scrollIntoView({behavior:"smooth",block:"start"});
 }
 async function save(e:FormEvent){
  e.preventDefault();if(!visit||requesting.current||preparing)return;
  if(!item.food.trim()||!item.location.trim()||!item.taster.trim()){setError("Enter the food item, location, and who tasted it.");return;}
  requesting.current=true;setBusy(true);setError("");setNotice("");
  const id=item.id||crypto.randomUUID();setItem(old=>({...old,id}));
  try{
   const f=new FormData();Object.entries({account:ACTIVE_ACCOUNT,id:visit.id,itemId:id,revision:String(visit.revision),food:item.food,location:item.location,taster:item.taster,notes:item.notes,removePhoto:String(removePhoto)}).forEach(([k,v])=>f.set(k,v));if(photo)f.set("photo",photo);
   const data=await api("/visits",{method:"POST",body:f});setVisit(data.visit);setHistoryFoods(old=>[...new Set([...old,item.food.trim()])].slice(0,300));clearItem(item.taster);setNotice(item.id?"Tasting updated.":"Tasting saved. You can add another item.");
  }catch(e){setError(errorMessage(e));}finally{requesting.current=false;setBusy(false);}
 }
 async function refreshVisit(){
  if(!visit||requesting.current)return;requesting.current=true;setBusy(true);setError("");
  try{const data=await api(visitsQuery(visit.id));setVisit(data.visit);setNotice("Visit refreshed.");if(data.visit.submittedAt)clearItem();}
  catch(e){setError(errorMessage(e));}finally{requesting.current=false;setBusy(false);}
 }
 function finish(){
  if(!visit||!visit.items.length||busy||preparing)return;
  if(dirty){setError("Save or clear the current tasting before submitting the visit.");formRef.current?.scrollIntoView({behavior:"smooth",block:"start"});return;}
  setConfirm(true);setError("");
 }
 async function submit(){
  if(!visit||requesting.current||dirty)return;requesting.current=true;setBusy(true);setError("");
  try{const data=await postVisit("submit",{id:visit.id,revision:visit.revision});setVisit(data.visit);setConfirm(false);setNotice("");window.scrollTo({top:0,behavior:"instant"});}
  catch(e){setError(errorMessage(e));setConfirm(false);}finally{requesting.current=false;setBusy(false);}
 }
 const suggestions=[...new Set([...historyFoods,...(visit?.items.map(i=>i.food)||[])])].filter(f=>!item.food||f.toLowerCase().includes(item.food.toLowerCase())).slice(0,8);
 const imagePreview=preview||(!removePhoto&&item.photo&&visit?regionalPhotoUrl(visit.id,item.id):"");
 const titleText=screen==="accounts"?"Regional Leadership Corner":screen==="account"?selectedAccount.name:"Taste of Game Day";
 const subtitle=screen==="accounts"?"Account Tools":screen==="account"?"Account Tools":"Mercedes-Benz Stadium";
 const Icon=screen==="accounts"?Globe2:screen==="account"?Building2:UtensilsCrossed;
 return <>
  <nav className={s.toolbar}><button className={s.back} onClick={back} disabled={busy||preparing}><ArrowLeft size={18}/>{screen==="accounts"?"Back To Dashboard":screen==="account"?"Regional Leadership Corner":screen==="visits"?"Account":screen==="new"?"Visit History":"Visits"}</button><button className={s.lockButton} onClick={lock} disabled={busy||preparing}><LockKeyhole size={16}/> Lock</button></nav>
  <header className={s.hero}><span className={s.heroIcon}><Icon size={30}/></span><div><h1>{titleText}</h1><p>{subtitle}</p></div></header>
  {screen==="accounts"&&<section className={s.section}>
   <h2 className={s.sectionTitle}>Accounts</h2><div className={s.accountGrid}>{REGIONAL_ACCOUNTS.map(a=><button key={a.id} className={s.accountCard} onClick={()=>{setSelectedAccount(a);go("account");}} data-enabled={a.enabled}><span className={s.accountIcon}><Folder size={25}/></span><span><strong>{a.name}</strong><small>{a.enabled?"Open Account":"Coming Soon"}</small></span><ChevronRight size={20}/></button>)}</div>
  </section>}
  {screen==="account"&&<section className={s.section}><h2 className={s.sectionTitle}>Leadership Tools</h2>{selectedAccount.enabled&&<button className={s.featureCard} onClick={openVisits}><span className={s.featureIcon}><UtensilsCrossed size={30}/></span><span><strong>Taste of Game Day</strong><small>Document Tastings &amp; Share Visit Reports</small></span><ChevronRight size={22}/></button>}{accountId(selectedAccount.id)&&<a className={s.featureCard} href={ipoePath(selectedAccount.id)} style={{textDecoration:"none"}}><span className={s.featureIcon}><ClipboardCheck size={30}/></span><span><strong>I.P.O.E.</strong><small>Culinary Audit &amp; Corrective Action Plan</small></span><ChevronRight size={22}/></a>}{!selectedAccount.enabled&&!accountId(selectedAccount.id)&&<p className={s.empty}>Leadership tools for this account are coming soon.</p>}</section>}
  {screen==="visits"&&<section className={s.section}>
   <button className={s.primary} disabled={busy} onClick={()=>{setTitle("");setLead("");newId.current="";go("new");}}><Plus size={21}/> Start New Visit</button>
   <div className={s.historyHeader}><h2 className={s.sectionTitle}>Visit History</h2><button className={s.iconButton} aria-label="Refresh visit history" disabled={busy} onClick={()=>loadVisits(activeQuery,false)}><RefreshCw size={19}/></button></div>
   <form className={s.search} onSubmit={e=>{e.preventDefault();void loadVisits(query.trim(),false);}}><label className={s.searchField}><Search size={19}/><input aria-label="Search visits" placeholder="Search visits, items, names or locations" value={query} maxLength={160} onChange={e=>setQuery(e.target.value)}/></label><button type="submit" className={s.secondary} disabled={busy}>Search</button></form>
   {activeQuery&&<button className={s.clearSearch} onClick={()=>{setQuery("");void loadVisits("",false);}} disabled={busy}><X size={16}/> Clear Search</button>}
   {busy&&!list.length?<p className={s.empty}>Loading visits…</p>:!list.length?<p className={s.empty}>{activeQuery?"No matching visits on this page.":"No visits yet. Start a new Taste of Game Day visit."}</p>:<div className={s.visitList}>{list.map(v=><button key={v.id} className={s.visitCard} disabled={busy} onClick={()=>openVisit(v.id)}><span className={s.visitIcon}>{v.submittedAt?<ClipboardList size={23}/>:<Clock3 size={23}/>}</span><span><strong>{visitTitle(v)}</strong><small>{regionalStamp(v.createdAt)} · {v.count} {v.count===1?"tasting":"tastings"}</small>{v.lead&&<small>{v.lead}</small>}</span><span className={v.submittedAt?s.submitted:s.draft}>{v.submittedAt?"Submitted":"Draft"}</span><ChevronRight size={17}/></button>)}</div>}
   {cursor&&<button className={s.secondary+" "+s.full} disabled={busy} onClick={()=>loadVisits(activeQuery,true)}>{busy?"Loading…":"Load More Visits"}</button>}
  </section>}
  {screen==="new"&&<section className={s.panel}><h2 className={s.sectionTitle}>Start A Visit</h2><form className={s.form} onSubmit={newVisit}><label>Event / Visit Name <small>(Optional)</small><input placeholder="e.g. Falcons vs. Saints" maxLength={140} value={title} onChange={e=>{setTitle(e.target.value);newId.current="";}} disabled={busy}/></label><label>Visit Lead <small>(Optional)</small><input placeholder="Regional team member" maxLength={100} value={lead} onChange={e=>{setLead(e.target.value);newId.current="";}} disabled={busy}/></label><button className={s.primary} disabled={busy}><Plus size={20}/>{busy?"Starting…":"Start Visit"}</button></form></section>}
  {screen==="visit"&&visit&&<>
   <section className={s.visitBanner}><div><span className={visit.submittedAt?s.submitted:s.draft}>{visit.submittedAt?<Check size={14}/>:<Clock3 size={14}/>} {visit.submittedAt?"Visit Submitted":"Visit In Progress"}</span><h2>{visitTitle(visit)}</h2><p>{regionalStamp(visit.createdAt)}{visit.lead?" · "+visit.lead:""}</p></div><div className={s.count}><strong>{visit.items.length}</strong><span>Tastings</span></div></section>
   {visit.submittedAt?<><ReportActions key={visit.id} visit={visit}/><h2 className={s.sectionTitle}>Tasting Findings</h2></>:<section className={s.panel} ref={formRef}>
    <div className={s.formHeading}><h2 className={s.sectionTitle}>{item.id&&visit.items.some(i=>i.id===item.id)?"Edit Tasting":"Add Tasting"}</h2>{dirty&&<button className={s.clearSearch} disabled={busy||preparing} onClick={()=>{clearItem(item.taster);setError("");setNotice("");}}><X size={16}/> Clear</button>}</div>
    <form className={s.form} onSubmit={save}><fieldset disabled={busy||visit.items.length>=MAX_TASTINGS&&!item.id}>
     <div className={s.foodField}><label htmlFor="tasting-food">Food Item</label><div className={s.combo}><input id="tasting-food" required autoComplete="off" maxLength={140} placeholder="Type or select a food item" value={item.food} onFocus={()=>setDropdown(true)} onChange={e=>{setItem({...item,food:e.target.value});setDropdown(true);}} onKeyDown={e=>{if(e.key==="Escape")setDropdown(false);}}/><button type="button" aria-label="Show food item choices" aria-expanded={dropdown} onClick={()=>setDropdown(!dropdown)}><ChevronDown size={20}/></button></div>
     {dropdown&&<div className={s.suggestions}><div className={s.suggestionLabel}>{suggestions.length?"Previously Tasted Items":"Type Any Food Item"}</div>{suggestions.map(f=><button type="button" key={f} onClick={()=>{setItem({...item,food:f});setDropdown(false);}}>{f}</button>)}<button className={s.useTyped} type="button" onClick={()=>setDropdown(false)}>{item.food.trim()?"Use “"+item.food.trim()+"”":"Close"} <Check size={16}/></button></div>}</div>
     <label>Location<input required maxLength={140} placeholder="Stand, club, suite or kitchen" value={item.location} onFocus={()=>setDropdown(false)} onChange={e=>setItem({...item,location:e.target.value})}/></label>
     <label>Tasted By<input required maxLength={120} placeholder="Name of person tasting" value={item.taster} onFocus={()=>setDropdown(false)} onChange={e=>setItem({...item,taster:e.target.value})}/></label>
     <div className={s.photoField}><strong>Photo <small>(Optional)</small></strong>
      <input ref={camera} className={s.hiddenInput} type="file" accept="image/*" capture="environment" aria-label="Take tasting photo" onChange={e=>choosePhoto(e.target.files?.[0])}/><input ref={picker} className={s.hiddenInput} type="file" accept="image/*" aria-label="Choose tasting photo" onChange={e=>choosePhoto(e.target.files?.[0])}/>
      {imagePreview&&<div className={s.photoPreview}><img alt="Tasting photo preview" src={imagePreview}/><button type="button" className={s.secondary} onClick={()=>{setPhoto(null);setRemovePhoto(true);}}><X size={16}/> Remove Photo</button></div>}
      <div className={s.actions}><button type="button" className={s.upload} disabled={preparing} onClick={()=>camera.current?.click()}><Camera size={23}/> Take Photo</button><button type="button" className={s.upload} disabled={preparing} onClick={()=>picker.current?.click()}><ImagePlus size={23}/> Choose Photo</button></div>{preparing&&<p className={s.muted} role="status">Preparing photo…</p>}
     </div>
     <label>Notes <small>(Optional)</small><textarea maxLength={2000} rows={4} placeholder="Taste, presentation, quality, temperature, feedback or opportunities…" value={item.notes} onChange={e=>setItem({...item,notes:e.target.value})}/></label>
     {error&&<p className={s.error} role="alert">{error}</p>}{notice&&<p className={s.success} role="status"><CheckCircle2 size={18}/>{notice}</p>}
     <button className={s.primary} type="submit" disabled={busy||preparing}><Plus size={19}/>{busy?"Saving…":item.id&&visit.items.some(i=>i.id===item.id)?"Save Changes":"Save Tasting"}</button>
    </fieldset></form>
    {error?.includes("updated elsewhere")&&<button className={s.secondary+" "+s.full} onClick={refreshVisit} disabled={busy}><RefreshCw size={18}/> Reload Visit</button>}
   </section>}
   {!visit.submittedAt&&<h2 className={s.sectionTitle}>Saved Tastings <small>{visit.items.length}</small></h2>}
   {visit.items.length?<div className={s.tastings}>{visit.items.map((t,i)=><TastingCard key={t.id} item={t} visit={visit} index={i} onEdit={visit.submittedAt?undefined:()=>edit(t)}/>)}</div>:<p className={s.empty}>Your saved tastings will appear here. Add items as you visit each location.</p>}
   {!visit.submittedAt&&<section className={s.finishPanel}>
    {confirm?<><h2>Submit This Visit?</h2><p>{visit.items.length} tastings will be locked into the final report and saved in visit history.</p><div className={s.actions}><button className={s.secondary} disabled={busy} onClick={()=>setConfirm(false)}>Keep Tasting</button><button className={s.primary} disabled={busy} onClick={submit}><Send size={18}/>{busy?"Submitting…":"Submit Visit"}</button></div></>:<><button className={s.primary} onClick={finish} disabled={busy||preparing||!visit.items.length}><Send size={20}/> Submit Completed Visit</button><p className={s.muted}>Saved tastings remain in your draft until you submit.</p>{error&&<p className={s.error} role="alert">{error}</p>}</>}
   </section>}
  </>}
  {error&&!(screen==="visit"&&visit&&!visit.submittedAt)&&<p className={s.error} role="alert">{error}</p>}
 </>;
}
