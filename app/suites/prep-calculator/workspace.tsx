"use client";
import {useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {LockKeyhole,UnlockKeyhole,Search,X,Printer,Download,ClipboardCheck,ChevronRight,ChevronDown,AlertCircle,CheckCircle2,Snowflake,Flame,Utensils,CakeSlice,ArrowDown,BookOpen,ExternalLink} from "lucide-react";
import {calculate,csvText,nachoWarning,normalizePlan,rowSignature,TABS,TAB_NAMES,validQty,type Plan,type PrepData,type PrepRow,type Tab,type Completion} from "./model";
import {readTransfer,watchSweepReset,PREP_DRAFT_STORAGE,type SweepTransfer} from "../event-planner/transfer";
import s from "./prep.module.css";
const API="/api/suites/prep-calculator/auth",PATH="/suites/prep-calculator",STORAGE=PREP_DRAFT_STORAGE;
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const empty:Plan={event:"",date:"",buffer:0,orders:{}};
const icons={cold:Snowflake,hot:Flame,condiments:Utensils,dessert:CakeSlice};
async function auth(action:string,pin?:string){
 const response=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,pin}),cache:"no-store"});
 const body=await response.json().catch(()=>({}));if(!response.ok)throw Error(body.error||"Unable to continue.");
}
export function Unlock(){
 const [pin,setPin]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent){e.preventDefault();if(busy||pin.length!==4)return;setBusy(true);setError("");
  try{await auth("login",pin);window.location.reload()}catch(err){setError(err instanceof Error?err.message:"Unable to unlock.");setPin("");setBusy(false)}}
 return <section className={s.lockPanel}><span className={s.lockIcon}><LockKeyhole size={34}/></span><h2>Management PIN</h2><p>Enter Your Management PIN To Open The Protected Suites Prep Calculator.</p>
  <form onSubmit={submit} className={s.form}><label htmlFor="prep-pin">Four-Digit PIN</label><input id="prep-pin" className={s.pin} type="password" inputMode="numeric" autoComplete="current-password" maxLength={4} pattern="[0-9]{4}" placeholder="••••" value={pin} disabled={busy} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} required/>
  {error&&<p role="alert" className={s.error}>{error}</p>}<button className={s.primary} disabled={busy||pin.length!==4}><UnlockKeyhole size={20}/>{busy?"Unlocking…":"Unlock Prep Calculator"}</button></form>
 </section>;
}
function Notes({title,children}:{title:string;children:React.ReactNode}){return <details className={s.notes}><summary>{title}<ChevronRight size={18}/></summary><div className={s.notesBody}>{children}</div></details>}
export function PrepWorkspace({data}:{data:PrepData}){
 const [plan,setPlan]=useState<Plan>(empty),[report,setReport]=useState<Plan|null>(null),[query,setQuery]=useState(""),[selectedOnly,setSelectedOnly]=useState(false),[active,setActive]=useState<Tab>("cold"),[showZero,setShowZero]=useState(false),[completion,setCompletion]=useState<Record<string,Completion>>({}),[restored,setRestored]=useState(false),[saveStatus,setSaveStatus]=useState(""),[message,setMessage]=useState(""),[locking,setLocking]=useState(false),[lockError,setLockError]=useState("");
 const resultRef=useRef<HTMLElement>(null),jumpRef=useRef(false);
 useEffect(()=>watchSweepReset(),[]);
 const [importedId,setImportedId]=useState(""),[importInfo,setImportInfo]=useState<SweepTransfer|null>(null);
 useEffect(()=>{
  try{const raw=localStorage.getItem(STORAGE),d=raw?JSON.parse(raw):{};if(raw){setPlan(normalizePlan(d.plan));if(d.report)setReport(normalizePlan(d.report));if(TABS.includes(d.active))setActive(d.active);setShowZero(Boolean(d.showZero));
   if(d.completion&&typeof d.completion==="object"){setCompletion(Object.fromEntries(Object.entries(d.completion).filter((entry):entry is [string,Completion]=>{const [k,v]=entry;return Boolean(data.rows.some(r=>r.id===k)&&v&&typeof v==="object"&&typeof (v as Completion).done==="boolean"&&typeof (v as Completion).signature==="string"&&typeof (v as Completion).date==="string"&&((v as Completion).date===""||/^\d{4}-\d{2}-\d{2}$/.test((v as Completion).date)))})))}
  }const imported=readTransfer();const oldId=typeof d.importedId==="string"?d.importedId:"";setImportedId(oldId);if(imported){setImportInfo(imported);if(imported.id!==oldId){const next=normalizePlan({event:imported.event,date:imported.date,buffer:imported.buffer,orders:imported.prepOrders});setPlan(next);setReport(next);setActive("cold");setShowZero(false);setImportedId(imported.id);setMessage("Sweep Imported — Prep Sheets Generated");jumpRef.current=true;}}}catch{}finally{setRestored(true)}
 },[data]);
 useEffect(()=>{if(!restored)return;try{localStorage.setItem(STORAGE,JSON.stringify({plan,report,active,showZero,completion,importedId}));setSaveStatus("Saved On This Device")}catch{setSaveStatus("Device Storage Unavailable — Keep This Page Open")}},[restored,plan,report,active,showZero,completion,importedId]);
 useEffect(()=>{if(report&&jumpRef.current){jumpRef.current=false;resultRef.current?.scrollIntoView({behavior:"smooth",block:"start"})}},[report]);
 const selected=data.items.filter(i=>validQty(plan.orders[i.id])>0);
 const ordersCount=selected.reduce((n,i)=>n+validQty(plan.orders[i.id]),0);
 const visibleItems=data.items.filter(i=>(!selectedOnly||validQty(plan.orders[i.id])>0)&&i.name.toLowerCase().includes(query.toLowerCase().trim()));
 const dirty=report!==null&&JSON.stringify(normalizePlan(plan))!==JSON.stringify(report);
 const rows=useMemo(()=>report?calculate(data,report.orders,report.buffer,showZero):[],[data,report,showZero]);
 const actualRows=useMemo(()=>report?calculate(data,report.orders,report.buffer,false):[],[data,report]);
 const tabRows=rows.filter(r=>r.tab===active);
 const signature=(r:PrepRow)=>report?rowSignature(report,actualRows.find(a=>a.id===r.id)||r):"";
 const currentCompletion=(r:PrepRow)=>{const c=completion[r.id],key=signature(r);return report&&c?.signature===key?c:{done:false,date:"",signature:key}};
 const allDone=actualRows.filter(r=>currentCompletion(r).done).length;
 const warn=nachoWarning(data,plan.orders),omitted=selected.filter(i=>data.unmapped.includes(i.id));
 function update<K extends keyof Plan>(key:K,value:Plan[K]){setPlan(p=>({...p,[key]:value}));setMessage("")}
 function setQty(id:number,value:string){setPlan(p=>({...p,orders:{...p.orders,[id]:validQty(value)}}));setMessage("")}
 function clear(){
  if((selected.length||report)&&!window.confirm("Clear all suite orders and prep completion checks? Event name, date and production buffer will stay."))return;
  setPlan(p=>({...p,orders:{}}));setReport(null);setCompletion({});setMessage("Suite orders cleared.");setQuery("");setSelectedOnly(false)
 }
 function generate(e:FormEvent){
  e.preventDefault();const clean=normalizePlan(plan);
  if(!selected.length&&!showZero){setMessage("Enter at least one suite order, or choose Show Items With No Orders.");return}
  const nextRows=calculate(data,clean.orders,clean.buffer,false);
  setCompletion(prev=>Object.fromEntries(nextRows.flatMap(r=>{const before=prev[r.id];return before&&before.signature===rowSignature(clean,r)?[[r.id,before]]:[]})));
  jumpRef.current=true;setReport(clean);setActive("cold");setMessage("Prep Sheets Updated");
 }
 function updateCompletion(r:PrepRow,patch:Partial<Completion>){
  if(!report||dirty||!r.hasOrders)return;
  setCompletion(p=>({...p,[r.id]:{...currentCompletion(r),...patch,signature:signature(r)}}))
 }
 async function lock(){setLocking(true);setLockError("");try{await auth("logout");window.location.replace(PATH)}catch{setLockError("Unable to lock the calculator. Please try again.");setLocking(false)}}
 function exportCsv(){
  if(!report||dirty)return;const csv=csvText([
   ["Suites Prep Calculator",TAB_NAMES[active]],["Event",report.event||"Untitled Event"],["Event Date",report.date||"Not Set"],["Extra Production",report.buffer+"%"],["Reference","Northwest Stadium • Source-derived planning estimates"],[],
   ["Done","Prep Item","Quantity To Prep","Prep Completion Date","Menu Item"],
   ...tabRows.map(r=>{const c=currentCompletion(r);return [c.done?"Yes":"No",r.name,r.quantity.join("\n"),c.date,r.sources.join("; ")]})
  ]);
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=((report.event||"Suites").replace(/[^a-zA-Z0-9_-]+/g,"-").slice(0,90))+"-"+active+"-prep.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const dateLabel=(date:string)=>date?new Date(date+"T12:00:00Z").toLocaleDateString("en-US",{timeZone:"America/New_York",weekday:"short",month:"short",day:"numeric",year:"numeric"}):"Date Not Set";
 return <>
 <div className={s.statusBar}><span><LockKeyhole size={15}/> Management Access</span><button onClick={lock} disabled={locking}>{locking?"Locking…":"Lock Calculator"}</button></div>
 {lockError&&<p className={s.error} role="alert">{lockError}</p>}
 <div className={s.reference}><strong>Northwest Stadium · Protected Test Library</strong><span>66 Menu Items · 137 Prep Tasks</span><small>Planning ratios reconstructed from the original calculator's displayed quantities. Review working yields and package sizes before using for production.</small></div>
 {importInfo&&<div className={s.reference}><strong>Latest Event Planner Sweep</strong><span>{importInfo.event}</span><small>{importInfo.manualCount} Manual / Partial Items · {importInfo.componentCount} Component Rows. Review excluded quantities and kitchen notes separately.</small><a className={s.sourceLink} href="/suites/event-planner">Open Event Planner <ChevronRight size={16}/></a></div>}
 <form className={s.planner} onSubmit={generate}>
 <section className={s.setup}>
  <div className={s.sectionTop}><h2>Plan The Event</h2><span>{saveStatus}</span></div>
  <div className={s.fields}><label>Event / Game<input value={plan.event} onChange={e=>update("event",e.target.value)} maxLength={140} placeholder="e.g. Falcons vs. Saints"/></label><label>Event Date<input type="date" value={plan.date} onChange={e=>update("date",e.target.value)}/></label><label>Extra Production<select value={plan.buffer} onChange={e=>update("buffer",Number(e.target.value))}><option value={0}>None</option><option value={5}>5%</option><option value={10}>10%</option></select></label></div>
  <div className={s.overview}><div><strong>{selected.length}</strong><small>Menu Items</small></div><div><strong>{ordersCount.toLocaleString()}</strong><small>Suite Orders</small></div><div><strong>{plan.buffer}%</strong><small>Extra Production</small></div></div>
 </section>
 <section className={s.setup}>
  <div className={s.sectionTop}><h2>Suite Orders</h2><button type="button" className={s.clear} onClick={clear}>Clear All</button></div>
  <label className={s.searchLabel} htmlFor="prep-search">Find A Menu Item</label><div className={s.search}><Search size={20}/><input id="prep-search" type="search" value={query} placeholder="Search Menu Items" onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="Clear search" onClick={()=>setQuery("")}><X size={18}/></button>}</div>
  <label className={s.check}><input type="checkbox" checked={selectedOnly} onChange={e=>setSelectedOnly(e.target.checked)}/> Show Selected Menu Items Only</label>
  <div className={s.menuHeader}><span>Menu Item</span><span>Suite Orders</span></div>
  <div className={s.menuList} aria-label="Menu items">{visibleItems.map(i=><div key={i.id} className={s.menuRow} data-selected={validQty(plan.orders[i.id])>0}><label htmlFor={"prep-qty-"+i.id}>{i.name}{data.unmapped.includes(i.id)&&<small>No Prep Task In Source</small>}</label><input id={"prep-qty-"+i.id} aria-label={i.name+" suite orders"} type="number" inputMode="numeric" min={0} max={9999} step={1} value={plan.orders[i.id]||""} placeholder="0" onChange={e=>setQty(i.id,e.target.value)}/></div>)}
  {!visibleItems.length&&<p className={s.empty}>No Matching Menu Items.</p>}</div>
  <p className={s.hint}>For nachos, enter all orders in the base row, then enter upgraded meats separately in the add-on rows. Shared prep is combined automatically.</p>
  {warn&&<p className={s.warning} role="alert"><AlertCircle size={18}/>{warn}</p>}
  {!!omitted.length&&<p className={s.warning}><AlertCircle size={18}/>No source prep tasks for: {omitted.map(i=>i.name).join("; ")}. Add these to your manual prep list.</p>}
  <label className={s.check}><input type="checkbox" checked={showZero} onChange={e=>setShowZero(e.target.checked)}/> Show Items With No Orders</label>
  <button className={s.primary} type="submit"><ClipboardCheck size={20}/> Create Prep List</button>
  {message&&<p className={s.saved} role="status">{message}</p>}
 </section>
 </form>
 {report&&<section ref={resultRef} className={s.report} aria-label="Generated prep sheet">
  <div className={s.reportHead}><div><p>Suites · Event Prep</p><h2>{report.event||"Untitled Event"}</h2><span>{dateLabel(report.date)} · {report.buffer}% Extra Production</span></div><div className={s.reportCount}><strong>{allDone}/{actualRows.length}</strong><span>Complete</span></div></div>
  {dirty&&<p className={s.warning}><AlertCircle size={19}/> Orders Changed. Generate A New Prep List Before Printing, Exporting Or Recording Completion.</p>}
  <div className={s.tabs} role="group" aria-label="Prep sheet categories">{TABS.map(t=>{const Icon=icons[t],n=actualRows.filter(r=>r.tab===t).length;return <button key={t} aria-pressed={active===t} onClick={()=>setActive(t)}><Icon size={19}/><span>{TAB_NAMES[t]}<small>{n} Tasks</small></span><ChevronRight size={16}/></button>})}</div>
  <div className={s.sheetHead}><h2>{TAB_NAMES[active]}</h2><label className={s.check}><input type="checkbox" checked={showZero} onChange={e=>setShowZero(e.target.checked)}/> Show Zero Orders</label></div>
  <div className={s.actions}><button className={s.secondary} onClick={()=>window.print()} disabled={dirty}><Printer size={18}/> Print Prep Sheet</button><button className={s.secondary} onClick={exportCsv} disabled={dirty}><Download size={18}/> Download CSV</button></div>
  <div className={s.sheet}>
   {tabRows.length===0?<p className={s.empty}>No Prep Required For This Category.</p>:tabRows.map(r=>{
    const c=currentCompletion(r);return <article key={r.id} className={s.prepRow} data-done={c.done} data-zero={!r.hasOrders}>
     <div className={s.taskInfo}><div className={s.taskTitle}><input type="checkbox" aria-label={r.name+" complete"} checked={c.done} disabled={dirty||!r.hasOrders} onChange={e=>updateCompletion(r,{done:e.target.checked,date:e.target.checked?(c.date||today()):""})}/><h3>{r.name}</h3>{c.done&&<CheckCircle2 size={18}/>}</div><div className={s.quantity}>{r.quantity.map((q,i)=><strong key={i}>{q}</strong>)}</div><p className={s.sourceNames}>{r.sources.join(" · ")}</p></div>
     <div className={s.taskDate}><label>Prep Completion Date<input type="date" aria-label={r.name+" completion date"} disabled={dirty||!r.hasOrders} value={c.date} onChange={e=>updateCompletion(r,{date:e.target.value})}/></label></div>
    </article>
   })}
  </div>
  <p className={s.hint}>Combined quantities are rounded up after aggregation. Prep checks and completion dates save on this device, not across staff phones.</p>
 </section>}
 <div className={s.after}>
  <Notes title="Recipes Not Yet Added"><p>{data.missing.join(", ")} need recipes. {data.excluded.join(", ")} intentionally omitted by the source chef. None are included in the calculations.</p></Notes>
  <Notes title="Conversion Notes"><p>Cases, cans, loaves and counted items round up after merging the menu orders. Quantities in pounds, quarts and gallons use the source calculator's demonstrated working yields. Pork belly: 15 lb raw per case, approximate 65% cooked yield. Gehl's cheese: 4 × 140 oz per case; approximate volume-to-weight yield. Asparagus: approximately 2 lb per bunch, 11 lb per case. Weight-based sauces/dips use the reference planning density; actual volume may vary. Deviled egg mix: estimated 2 cups (½ quart) per order.</p><p>Crab salad shows crab input, not finished salad weight. Brisket and pork appear as separate seasoning and cooked-yield steps for the same product. Mortadella, lettuce, sauces and other shared prep combine all participating menu orders. Pistachio Cream appears on both Hot and Condiments sheets as in the source — coordinate those steps.</p><p>Source snapshot: October 24, 2026. This test library uses source-derived prep rates, not the source chef's editable recipe files. Verify working yields and pack sizes; changes to the source will not automatically update this app.</p></Notes>
  <a className={s.sourceLink} href="/suites/order-guide"><BookOpen size={19}/> Open Suites Order Guide <ChevronRight size={18}/></a>
 </div>
 </>;
}
