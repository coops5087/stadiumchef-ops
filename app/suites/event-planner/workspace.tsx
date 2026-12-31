"use client";
import {useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {LockKeyhole,UnlockKeyhole,CloudUpload,FileCheck2,ClipboardList,ClipboardCheck,ChevronRight,AlertCircle,CheckCircle2,History,Search,Download,ArrowUpRight,Trash2,RotateCcw} from "lucide-react";
import {aggregate,buildTransfer,suggestion,type CatalogItem,type Mapping} from "./mapping";
import {SWEEP_STORAGE,choiceKey,rowChanges,readSweepHistory,deleteSweepData,watchSweepReset,type SweepReport,type SweepSnapshot,type SweepArchive,type Choice} from "./transfer";
import {MAX_PDF_BYTES} from "./parse-report";
import {csvText} from "../prep-calculator/model";
import s from "../prep-calculator/prep.module.css";
import p from "./planner.module.css";
const ROOT="/suites/event-planner",API="/api/suites/event-planner";
async function auth(action:string,pin?:string){
 const res=await fetch(API+"/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,pin}),cache:"no-store"});
 const body=await res.json().catch(()=>({}));if(!res.ok)throw Error(body.error||"Unable to continue.");
}
export function Unlock(){
 const [pin,setPin]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent){e.preventDefault();if(pin.length!==4||busy)return;setBusy(true);setError("");try{await auth("login",pin);window.location.reload();}catch(e){setError(e instanceof Error?e.message:"Unable to unlock.");setPin("");setBusy(false);}}
 return <section className={s.lockPanel}><span className={s.lockIcon}><LockKeyhole size={34}/></span><h2>Management PIN</h2><p>Unlock the event planner and both Suites calculators.</p><form className={s.form} onSubmit={submit}><label htmlFor="planner-pin">Four-Digit PIN</label><input id="planner-pin" className={s.pin} type="password" inputMode="numeric" autoComplete="current-password" maxLength={4} pattern="[0-9]{4}" value={pin} disabled={busy} placeholder="••••" onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} required/>{error&&<p className={s.error} role="alert">{error}</p>}<button className={s.primary} disabled={busy||pin.length!==4}><UnlockKeyhole size={20}/>{busy?"Unlocking…":"Unlock Event Planner"}</button></form></section>;
}
type Filter="review"|"matched"|"component"|"manual"|"all";
const fmtDate=(date:string)=>new Date(date+"T12:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"America/New_York"});
function exportReview(report:SweepReport,choices:Record<string,Choice>,catalog:CatalogItem[]){
 const csv=csvText([["Event Date",report.date],["Game Time",report.time],["Report Date",report.reportDate],["Item Number","Report Item","Category","Report Qty","Disposition","Confirmed Menu Orders","Calculator Item"],...report.rows.map(r=>{const c=choices[r.id];return [r.id,r.name,r.category,r.qty,c.target==="manual"?"Manual / not calculated":c.target==="covered"?"Covered component / verify extras":"Menu order",c.target==="manual"||c.target==="covered"?"":c.qty,catalog.find(i=>i.id===c.target)?.name||""]})]);
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="suites-sweep-review-"+report.date+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function Planner({catalog,mapping}:{catalog:CatalogItem[];mapping:Mapping}){
 const [report,setReport]=useState<SweepReport|null>(null),[choices,setChoices]=useState<Record<string,Choice>>({}),[event,setEvent]=useState(""),[buffer,setBuffer]=useState<0|5|10>(0),[fileName,setFileName]=useState(""),[history,setHistory]=useState<SweepSnapshot[]>([]),[filter,setFilter]=useState<Filter>("review"),[query,setQuery]=useState(""),[reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[dragging,setDragging]=useState(false),[err,setErr]=useState(""),[generated,setGenerated]=useState<SweepSnapshot|null>(null),[previous,setPrevious]=useState<SweepSnapshot|null>(null),[lockBusy,setLockBusy]=useState(false),[manageNotice,setManageNotice]=useState(""),[manageError,setManageError]=useState("");
 const input=useRef<HTMLInputElement>(null),reviewRef=useRef<HTMLDivElement>(null),resultRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{const h=readSweepHistory();setHistory(h);if(h[0])setGenerated(h[0]);return watchSweepReset();},[]);
 const savedEvents=useMemo(()=>{const groups=new Map<string,SweepSnapshot[]>();for(const snap of history){const key=snap.report.eventKey;const group=groups.get(key)||[];group.push(snap);groups.set(key,group);}return [...groups.entries()];},[history]);
 const presets=useMemo(()=>Object.fromEntries((report?.rows||[]).map(r=>[r.id,suggestion(r,mapping,catalog)])),[report,mapping,catalog]);
 const counts=useMemo(()=>{const n={matched:0,review:0,component:0,manual:0,all:0};for(const r of report?.rows||[]){const c=choices[r.id];if(!c)continue;n.all++;if(c.target==="manual")n.manual++;else if(c.target==="covered")n.component++;else if(c.review)n.review++;else n.matched++;}return n;},[choices,report]);
 const visible=(report?.rows||[]).filter(r=>{const c=choices[r.id];if(!c)return false;const kind=c.target==="manual"?"manual":c.target==="covered"?"component":c.review?"review":"matched";return (filter==="all"||kind===filter)&&((r.id+" "+r.name+" "+(catalog.find(i=>i.id===c.target)?.name||"")).toLowerCase().includes(query.toLowerCase().trim()))});
 const comparison=report&&previous?rowChanges(previous.report,report):[];
 const aggregateResult=useMemo(()=>{if(!report)return {result:null,error:""};try{return {result:aggregate(report,choices,catalog),error:""}}catch(e){return {result:null,error:e instanceof Error?e.message:"Review the mapping."}}},[report,choices,catalog]);
 function loadReport(r:SweepReport,h:SweepSnapshot[],name:string){
  const old=h.find(x=>x.report.eventKey===r.eventKey)||null;
  // Remember the review selection only for the same trusted ID and description, not its previous quantity.
  const prior=new Map<string,Choice>();
  for(const snap of [...h].reverse())for(const row of snap.report.rows){const c=snap.choices[row.id];if(c)prior.set(choiceKey(row),c);}
  const next:Record<string,Choice>={};for(const row of r.rows){const preset=suggestion(row,mapping,catalog),saved=prior.get(choiceKey(row));const valid=saved&&(saved.target==="manual"||saved.target==="covered"||catalog.some(i=>i.id===saved.target));const target=valid?saved.target:preset.target;next[row.id]={target,qty:row.qty,review:preset.kind==="review"||preset.kind==="manual"||Boolean(valid&&(saved.review||saved.target!==preset.target))};}
  setReport(r);setFileName(name);setChoices(next);setEvent(old?.transfer.event||"Suites Event · "+fmtDate(r.date)+" · "+r.time.replace(/:00 (?=[AP]M)/," "));setBuffer(old?.transfer.buffer||0);setPrevious(old);setGenerated(null);setFilter("review");setQuery("");setReviewed(false);setErr("");setManageNotice("");setManageError("");
  requestAnimationFrame(()=>reviewRef.current?.scrollIntoView({behavior:"smooth",block:"start"}));
 }
 async function upload(file?:File){
  if(!file||busy)return;if(!/\.pdf$/i.test(file.name)&&file.type!=="application/pdf"){setErr("Choose a Kitchen Summary PDF.");return;}
  if(file.size>MAX_PDF_BYTES){setErr("Use a PDF smaller than 4 MB.");return;}
  if(report&&!window.confirm("Replace this ungenerated or reviewed sweep? Only generated snapshots remain in history."))return;
  setBusy(true);setErr("");try{const res=await fetch(API+"/parse",{method:"POST",headers:{"Content-Type":"application/pdf"},body:file,cache:"no-store"});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||"Unable to read PDF.");const r=data.report as SweepReport;if(!r?.rows?.length)throw Error("No report rows found.");const h=readSweepHistory();setHistory(h);loadReport(r,h,file.name);}catch(e){setErr(e instanceof Error?e.message:"Unable to read report.");}finally{setBusy(false);if(input.current)input.current.value="";}
 }
 function edit(id:string,patch:Partial<Choice>){setChoices(x=>({...x,[id]:{...x[id],...patch,review:true}}));setReviewed(false);setErr("");}
 function generate(){
  if(!report||!reviewed||busy)return;setErr("");
  try{
   if(!event.trim())throw Error("Enter an event name.");
   if(!window.confirm("Generate both calculators? This replaces the previous quantities in both tools on this device. The earlier sweep stays in comparison history."))return;
   const transfer=buildTransfer(report,choices,catalog,event,buffer,crypto.randomUUID(),new Date().toISOString());
   const snapshot={report,transfer,choices};
   const h=readSweepHistory();
   const same=h.filter(x=>x.report.eventKey===report.eventKey).slice(0,1);
   const other=h.filter(x=>x.report.eventKey!==report.eventKey).slice(0,22);
   const list=[snapshot,...same,...other];localStorage.setItem(SWEEP_STORAGE,JSON.stringify({latest:transfer,history:list} satisfies SweepArchive));
   setHistory(list);setGenerated(snapshot);setManageNotice("");setReviewed(false);setReport(null);setChoices({});setFileName("");requestAnimationFrame(()=>resultRef.current?.scrollIntoView({behavior:"smooth",block:"start"}));
  }catch(e){setErr(e instanceof Error?e.message:"Could not save this plan on your device.");}
 }
 async function lock(){setLockBusy(true);try{await auth("logout");window.location.replace(ROOT);}catch{setLockBusy(false);setErr("Could not lock the planner.");}}
 function clearCurrent(remaining:SweepSnapshot[]){
  setReport(null);setChoices({});setEvent("");setBuffer(0);setFileName("");setPrevious(null);setGenerated(remaining[0]||null);setFilter("review");setQuery("");setReviewed(false);setDragging(false);setErr("");if(input.current)input.current.value="";
 }
 function discardUpload(){
  if(!report||busy||!window.confirm("Discard this current PDF upload and its review changes? Previously generated sweeps will stay saved."))return;
  const h=readSweepHistory();setHistory(h);clearCurrent(h);setManageNotice("Current upload discarded.");
 }
 function removeEvent(key:string,name:string){
  if(busy||!window.confirm("Delete "+name+" and all its saved sweeps from this device? Calculator drafts generated from this event (including edits) will be cleared. If another saved event remains, it becomes the latest sweep if needed. This cannot be undone."))return;
  try{
   setManageError("");setManageNotice("");const remaining=deleteSweepData(key);setHistory(remaining);setManageNotice("Event and saved sweeps deleted.");
   if(!report||report.eventKey===key)clearCurrent(remaining);
   else{setPrevious(remaining.find(x=>x.report.eventKey===report.eventKey)||null);setReviewed(false);}
  }catch(e){setManageError("Could not delete the event. Check device storage and try again.");}
 }
 function resetPlanner(){
  if(busy||!window.confirm("Reset Suites Event Planner? This permanently deletes all uploaded and saved event information, sweep history, and calculator drafts generated from the planner on this device, including edits. Independent calculator drafts, recipe libraries, and other StadiumOps tools stay intact. This cannot be undone."))return;
  try{setManageError("");setManageNotice("");deleteSweepData(null);setHistory([]);clearCurrent([]);setManageNotice("Event planner reset. Ready for a new upload.");}
  catch{setManageError("Could not reset the planner. Check device storage and try again.");}
 }
 function restore(snap:SweepSnapshot){if(report&&!window.confirm("Discard this ungenerated sweep?"))return;loadReport(snap.report,readSweepHistory(),"Saved sweep · "+fmtDate(snap.report.reportDate));setChoices({...snap.choices});setEvent(snap.transfer.event);setBuffer(snap.transfer.buffer);}
 return <>
 <div className={s.statusBar}><span><LockKeyhole size={15}/> Management Access</span><button disabled={lockBusy} onClick={lock}>{lockBusy?"Locking…":"Lock Planner & Tools"}</button></div>
 <section className={s.setup}>
  <div className={s.sectionTop}><h2>Upload Kitchen Summary</h2><span>PDF · Up To 4 MB</span></div>
  <input ref={input} type="file" accept=".pdf,application/pdf" className={p.hiddenInput} aria-label="Upload Kitchen Summary PDF" disabled={busy} onChange={e=>upload(e.target.files?.[0])}/>
  <button type="button" className={p.drop} data-dragging={dragging} disabled={busy} onClick={()=>input.current?.click()} onDragOver={e=>{e.preventDefault();if(!busy)setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);upload(e.dataTransfer.files?.[0])}}>
    <CloudUpload size={35}/><strong>{busy?"Reading Your Sweep…":"Choose PDF Or Drop It Here"}</strong><span>Kitchen Summary Report · Combined</span>
  </button>
  {report&&<button type="button" className={p.dangerButton+" "+p.discardButton} disabled={busy} onClick={discardUpload}><Trash2 size={18}/> Discard Current Upload</button>}
  <p className={s.hint}>Original PDF is processed for this upload and not retained. Only the combined menu rows and your approved plan are saved on this device.</p>
  {err&&<p className={s.error} role="alert">{err}</p>}{manageNotice==="Current upload discarded."&&<p className={s.saved} role="status">{manageNotice}</p>}
 </section>
 {generated&&!report&&<div className={p.success} ref={resultRef}><div className={p.successTitle}><CheckCircle2 size={25}/><div><h2>Event Production Generated</h2><p>{generated.transfer.event}</p></div></div><div className={p.stats}><div><strong>{Object.keys(generated.transfer.prepOrders).length}</strong><small>Prep Menu Items</small></div><div><strong>{Object.keys(generated.transfer.orderOrders).length}</strong><small>Order Menu Items</small></div><div><strong>{generated.transfer.manualCount}</strong><small>Manual Review</small></div></div>
  <div className={p.outputs}><a href="/suites/prep-calculator"><ClipboardCheck size={22}/><span><strong>Open Prep Calculator</strong><small>Generated Production Sheets</small></span><ChevronRight size={18}/></a><a href="/suites/order-guide"><ClipboardList size={22}/><span><strong>Open Order Guide</strong><small>Generated Purchasing List</small></span><ChevronRight size={18}/></a></div>
  <button className={s.secondary} onClick={()=>exportReview(generated.report,generated.choices,catalog)}><Download size={17}/> Download Review & Manual Items CSV</button><p className={s.hint}>Both tools use the latest generated sweep on this browser. Manual items and separately reported components still need kitchen review.</p>
 </div>}
 {report&&<div ref={reviewRef}>
  <section className={s.setup}><div className={p.file}><FileCheck2 size={24}/><div><strong>{fileName}</strong><small>{report.pageCount} Pages · {report.rows.length} Item Rows · {fmtDate(report.reportDate)} Report</small></div></div>
   <div className={p.eventFields}><label>Event Name<input value={event} onChange={e=>{setEvent(e.target.value);setReviewed(false);}} maxLength={140}/></label><div className={p.dateRow}><div><small>Event Date & Time</small><strong>{fmtDate(report.date)} · {report.time}</strong></div><label>Extra Production<select value={buffer} onChange={e=>{setBuffer(Number(e.target.value) as 0|5|10);setReviewed(false)}}><option value={0}>None</option><option value={5}>5%</option><option value={10}>10%</option></select></label></div></div>
   {!report.fullScope&&<p className={s.warning}><AlertCircle size={18}/> Full-stadium scope was not verified. Confirm this export includes all intended suites.</p>}
   {report.hasNotes&&<p className={s.hint}>Kitchen notes and special requests are not imported. Review the original notes separately, including allergies and timing.</p>}
  </section>
  {previous&&<section className={s.setup}><div className={s.sectionTop}><h2><History size={19}/> Sweep Changes</h2><span>{comparison.length} Changed Items</span></div><p className={s.hint}>Compared with the previous generated sweep for this event ({fmtDate(previous.report.reportDate)}). Raw report quantities, before production buffer.</p>{comparison.length?<div className={p.deltas}>{comparison.map(d=><div key={d.id+":"+d.name}><span>{d.name}<small>{d.before} → {d.after}</small></span><b data-up={d.delta>0}>{d.delta>0?"+":""}{d.delta}</b></div>)}</div>:<p className={s.saved}>No Item Quantity Changes.</p>}</section>}
  <section className={s.setup}>
  <div className={s.sectionTop}><h2>Review Import</h2><span>{report.rows.length} Rows</span></div>
  <div className={p.reviewStats}>
   {(["matched","review","component","manual","all"] as Filter[]).map(k=><button key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)} data-kind={k}><strong>{counts[k]}</strong><small>{{matched:"Matched",review:"Confirm",component:"Components",manual:"Manual",all:"All"}[k]}</small></button>)}
  </div>
  <p className={s.hint}>Item-number matches are suggested, not proof of serving size. Confirm highlighted rows; components are excluded from the calculators to avoid double counting. Manual items remain in the review export.</p>
  <div className={s.search}><Search size={18}/><input type="search" aria-label="Search report rows" placeholder="Search Items Or Item Numbers" value={query} onChange={e=>setQuery(e.target.value)}/></div>
  <div className={p.rows}>{visible.map(r=>{const c=choices[r.id],preset=presets[r.id],mapped=catalog.find(i=>i.id===c.target),manual=c.target==="manual",covered=c.target==="covered";return <article key={r.id} className={p.row} data-review={c.review||manual}>
   <div className={p.rowTitle}><div><strong>{r.name}</strong><small>#{r.id} · {r.category}</small></div><div className={p.qty}><b>{r.qty}</b><small>PDF Qty</small></div></div>
   <label>Map To Calculator<select aria-label={r.name+" mapping"} value={c.target} onChange={e=>edit(r.id,{target:e.target.value})}><option value="manual">Manual — Not Calculated</option><option value="covered">Covered Component — Do Not Duplicate</option>{catalog.map(i=><option key={i.id} value={i.id}>{i.name}{!i.hasPrep||!i.hasOrder?" (Partial Reference)":""}</option>)}</select></label>
   {!manual&&!covered&&<label className={p.qtyField}>Confirmed Suite Orders<input type="number" inputMode="numeric" aria-label={r.name+" confirmed orders"} min={0} max={9999} step={1} value={c.qty} onChange={e=>edit(r.id,{qty:e.target.value===""?0:Math.max(0,Math.min(9999,Math.floor(Number(e.target.value))))})}/></label>}
   {preset.note&&<small className={p.note}>{preset.note}</small>}
   {mapped&&(!mapped.hasOrder||!mapped.hasPrep)&&<small className={p.note}>Missing {!mapped.hasPrep?"prep tasks":""}{!mapped.hasOrder&&!mapped.hasPrep?" and ":""}{!mapped.hasOrder?"purchasing recipe":""}; check manually.</small>}
   </article>})}{!visible.length&&<p className={s.empty}>No Matching Rows.</p>}</div>
  </section>
  <section className={s.setup}><div className={s.sectionTop}><h2>Combined Menu Orders</h2><span>{Object.keys(aggregateResult.result?.totals||{}).length} Recipes</span></div>
   {aggregateResult.error?<p className={s.warning}><AlertCircle size={18}/>{aggregateResult.error}</p>:<details className={s.notes}><summary>View Combined Quantities <ChevronRight size={18}/></summary><div className={p.deltas}>{catalog.filter(i=>aggregateResult.result?.totals[i.id]).map(i=><div key={i.id}><span>{i.name}</span><b>{aggregateResult.result!.totals[i.id]}</b></div>)}</div></details>}
   <label className={p.confirm}><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/><span>I reviewed menu matches, serving sizes, components, and manual exceptions. Confirmed quantities are suite orders (10 guests per standard order), not individual portions.</span></label>
   <button className={s.primary} disabled={!reviewed||!!aggregateResult.error||busy} onClick={generate}><ClipboardCheck size={21}/> Generate Both Calculators</button>
   <button className={s.secondary+" "+p.export} onClick={()=>exportReview(report,choices,catalog)}><Download size={17}/> Download Review & Manual Items CSV</button>
   <p className={s.hint}>The latest sweep replaces prior calculator quantities on this device. The reference recipes and pack sizes still need local verification.</p>
   {err&&<p className={s.error} role="alert">{err}</p>}
  </section>
 </div>}
 <section className={s.setup}>
  <div className={s.sectionTop}><h2>Manage Events</h2><span>On This Device</span></div>
  {savedEvents.length?<div className={p.savedEvents}>{savedEvents.map(([key,sweeps])=><article className={p.savedEvent} key={key}>
   <div className={p.eventTitle}><div><strong>{sweeps[0].transfer.event}</strong><small>{fmtDate(sweeps[0].report.date)} · {sweeps.length} {sweeps.length===1?"Sweep":"Sweeps"}</small></div><button type="button" className={p.dangerButton} disabled={busy} onClick={()=>removeEvent(key,sweeps[0].transfer.event)} aria-label={"Delete event "+sweeps[0].transfer.event}><Trash2 size={17}/> Delete Event</button></div>
   <div className={p.history}>{sweeps.map(snap=><button key={snap.transfer.id} disabled={busy} onClick={()=>restore(snap)}><History size={19}/><span><strong>{fmtDate(snap.report.reportDate)} Report</strong><small>{snap.report.rows.length} Rows{snap.transfer.id===history[0]?.transfer.id?" · Latest":""}</small></span><ArrowUpRight size={17}/></button>)}</div>
  </article>)}</div>:<p className={s.empty}>No Saved Events.</p>}
  <button type="button" className={p.dangerButton+" "+p.resetButton} disabled={busy} onClick={resetPlanner}><RotateCcw size={19}/> Reset Event Planner</button>
  <p className={s.hint}>Remove all uploaded and saved event data and planner-generated calculator drafts. Recipes, matching rules and independent calculator drafts stay intact.</p>
  {manageError&&<p className={s.error} role="alert">{manageError}</p>}{manageNotice&&manageNotice!=="Current upload discarded."&&<p className={s.saved} role="status">{manageNotice}</p>}
 </section>
 </>;
}
