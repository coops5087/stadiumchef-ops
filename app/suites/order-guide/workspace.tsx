"use client";
import {useState,useMemo,useEffect,useRef,type FormEvent} from "react";
import {LockKeyhole,UnlockKeyhole,BookOpen,ChevronRight,ChevronDown,Search,X,ArrowLeft,Printer,ExternalLink,CookingPot,Utensils,Salad,CakeSlice,ShieldCheck,CheckCircle2,AlertCircle} from "lucide-react";
import {combined,single,kitchen,validQty,match,nachoWarning,csvText,componentScale,type Guide,type Orders,type MenuItem,type Purchase} from "./model";
import {readTransfer,watchSweepReset,ORDER_DRAFT_STORAGE,type SweepTransfer} from "../event-planner/transfer";
import s from "./order.module.css";
const API="/api/suites/order-guide";
async function auth(action:string,pin?:string){
 const response=await fetch(API+"/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,pin}),cache:"no-store"});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(body.error||"Unable To Continue");
}
export function Unlock(){
 const [pin,setPin]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||pin.length!==4)return;setBusy(true);setError("");
  try{await auth("login",pin);window.location.reload();}
  catch(e){setError(e instanceof Error?e.message:"Unable to unlock.");setPin("");setBusy(false);}
 }
 return <section className={s.lockPanel}><span className={s.lockIcon}><LockKeyhole size={34}/></span><h2>Management PIN</h2><p>Enter Your Management PIN To Open The Protected Suites Order Guide.</p>
  <form onSubmit={submit} className={s.form}><label htmlFor="order-pin">Four-Digit PIN</label><input id="order-pin" className={s.pin} type="password" inputMode="numeric" autoComplete="current-password" maxLength={4} pattern="[0-9]{4}" placeholder="••••" value={pin} disabled={busy} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} required/>{error&&<p role="alert" className={s.error}>{error}</p>}<button className={s.primary} disabled={busy||pin.length!==4}><UnlockKeyhole size={20}/>{busy?"Unlocking…":"Unlock Suites Order Guide"}</button></form>
 </section>;
}
export function ImportGuide(){
 const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||!file)return;setBusy(true);setError("");
  try{const res=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json"},body:await file.text(),cache:"no-store"});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||"Unable to import");window.location.reload();}
  catch(e){setError(e instanceof Error?e.message:"Import failed.");setBusy(false);}
 }
 return <section className={s.panel}><h2>Install Protected Order Guide</h2><p>One-time installation of the approved 66-item reference catalog.</p><form onSubmit={submit} className={s.form}><label htmlFor="guide-import">Approved Migration File</label><input id="guide-import" type="file" accept=".json,application/json" onChange={e=>setFile(e.target.files?.[0]||null)} required/>{error&&<p role="alert" className={s.error}>{error}</p>}<button className={s.primary} disabled={busy||!file}>{busy?"Installing…":"Install Order Guide"}</button></form></section>;
}
const STORAGE=ORDER_DRAFT_STORAGE;
const SOURCE="https://northwest-suites-ordering.aknightwilliams.chatgpt.site/";
const BUFFER=[0,5,10];
function download(rows:(string|number)[][],name:string){const blob=new Blob([csvText(rows)],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name.replace(/[^a-z0-9_-]/gi,"-")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function BufferSelect({value,onChange}:{value:number;onChange:(n:number)=>void}){return <label>Extra Production<select value={value} onChange={e=>onChange(Number(e.target.value))}>{BUFFER.map(n=><option key={n} value={n}>{n?n+"%":"None"}</option>)}</select></label>}
function SearchField({id,value,setValue,placeholder}:{id:string;value:string;setValue:(s:string)=>void;placeholder:string}){return <div className={s.search}><Search size={20}/><input id={id} type="search" value={value} onChange={e=>setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder}/>{value&&<button onClick={()=>setValue("")} type="button" aria-label="Clear Search"><X size={19}/></button>}</div>}
function Actions({printName,downloadName,onDownload,disabled=false}:{printName:string;downloadName:string;onDownload:()=>void;disabled?:boolean}){return <div className={s.actions}><button className={s.secondary} disabled={disabled} onClick={()=>window.print()}><Printer size={18}/>{printName}</button><button className={s.secondary} disabled={disabled} onClick={onDownload}><FileDownload/>{downloadName}</button></div>}
function FileDownload(){return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3v13m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>}
function Notes({title,children}:{title:string;children:React.ReactNode}){return <details className={s.notes}><summary>{title}<ChevronDown size={18}/></summary><div className={s.notesBody}>{children}</div></details>}
export function OrderGuide({data}:{data:Guide}){
 const [mode,setMode]=useState<"event"|"single">("event"),[locking,setLocking]=useState(false),[lockError,setLockError]=useState("");
 async function lock(){setLocking(true);try{await auth("logout");window.location.replace("/suites/order-guide");}catch{setLockError("Unable to lock. Try again.");setLocking(false)}}
 return <><div className={s.statusBar}><span><ShieldCheck size={16}/> Protected Reference Catalog</span><button onClick={lock} disabled={locking}><LockKeyhole size={16}/>{locking?"Locking…":"Lock Guide"}</button></div>{lockError&&<p className={s.error}>{lockError}</p>}
 <div className={s.reference}><strong>Northwest Stadium · Premium Culinary</strong><span>66 menu items · 10 guests per suite order</span><small>Reference catalog for testing. Verify Atlanta menu, vendor packs and working yields before placing orders.</small></div>
 <div className={s.mode} role="group" aria-label="Guide Mode"><button aria-pressed={mode==="event"} onClick={()=>setMode("event")}>Event Order Guide</button><button aria-pressed={mode==="single"} onClick={()=>setMode("single")}>Single Menu Item</button></div>
 {mode==="event"?<EventGuide data={data}/>:<SingleGuide items={data.items}/>}
 <footer className={s.sourceFooter}>Source: Northwest Stadium Premium Culinary · Pack sizes and working assumptions require local confirmation. <a href={SOURCE} target="_blank" rel="noopener noreferrer">Original Ordering Calculator <ExternalLink size={13}/></a></footer></>
}
function EventGuide({data}:{data:Guide}){
 const [orders,setOrders]=useState<Orders>({}),[event,setEvent]=useState(""),[buffer,setBuffer]=useState(0),[ready,setReady]=useState(false),[query,setQuery]=useState(""),[selectedOnly,setSelectedOnly]=useState(false),[report,setReport]=useState<{orders:Orders;event:string;buffer:number;rows:Purchase[]}|null>(null),[changed,setChanged]=useState(false),[buyQuery,setBuyQuery]=useState(""),[warning,setWarning]=useState("");
 const reportRef=useRef<HTMLDivElement>(null);
 const [importedId,setImportedId]=useState(""),[importInfo,setImportInfo]=useState<SweepTransfer|null>(null);
 useEffect(()=>watchSweepReset(),[]);
 useEffect(()=>{try{const stored=JSON.parse(localStorage.getItem(STORAGE)||"{}"),incoming=readTransfer(),oldId=typeof stored.importedId==="string"?stored.importedId:"",fresh=!!incoming&&incoming.id!==oldId;
  const source=fresh?incoming!.orderOrders:stored.orders, nextOrders=Object.fromEntries(data.items.map(i=>[i.id,validQty(source?.[i.id])])),nextEvent=fresh?incoming!.event:typeof stored.event==="string"?stored.event.slice(0,200):"",nextBuffer=fresh?incoming!.buffer:BUFFER.includes(stored.buffer)?stored.buffer:0;
  setOrders(nextOrders);setEvent(nextEvent);setBuffer(nextBuffer);setImportedId(fresh?incoming!.id:oldId);setImportInfo(incoming);
  if((fresh||stored.generated)&&Object.values(nextOrders).some(q=>q>0)){const w=nachoWarning(data.items,nextOrders);if(!w){setReport({orders:nextOrders,event:nextEvent,buffer:nextBuffer,rows:combined(data,nextOrders,nextBuffer)});setChanged(false);if(fresh)requestAnimationFrame(()=>reportRef.current?.scrollIntoView({behavior:"smooth",block:"start"}));}else setWarning(w);}
 }catch{}setReady(true)},[data]);
 useEffect(()=>{if(ready)try{localStorage.setItem(STORAGE,JSON.stringify({orders,event,buffer,importedId,generated:!!report&&!changed}))}catch{}},[orders,event,buffer,ready,importedId,report,changed]);
 const selection=data.items.filter(i=>validQty(orders[i.id])>0),total=selection.reduce((n,i)=>n+validQty(orders[i.id]),0);
 const visible=data.items.filter(i=>match(i.name,query)&&(!selectedOnly||validQty(orders[i.id])>0));
 function edit(id:string,value:string){setOrders(o=>({...o,[id]:validQty(value)}));setChanged(true);setWarning("")}
 function clear(){if(total&&!window.confirm("Clear all suite order quantities?"))return;setOrders({});setReport(null);setChanged(false);setWarning("")}
 function generate(){const w=nachoWarning(data.items,orders);if(w){setWarning(w);return;}if(!total){setWarning("Enter at least one suite order.");return;}setReport({orders:{...orders},event:event.trim(),buffer,rows:combined(data,orders,buffer)});setChanged(false);setWarning("");setBuyQuery("");requestAnimationFrame(()=>reportRef.current?.scrollIntoView({behavior:"smooth",block:"start"}))}
 function exportReport(){if(!report)return;download([["Event",report.event||"Event Order Guide"],["People per suite order",10],["Extra production %",report.buffer],["Menu item","Orders"],...data.items.filter(i=>report.orders[i.id]>0).map(i=>[i.name,report.orders[i.id]]),[],["Category","Ingredient","Buy","Pack size","Kitchen amount","Exact quantity and unit","Menu items","Status"],...report.rows.map(r=>[r.category,r.name,r.buy,r.pack,amounts(r),exact(r),r.used.join("; "),r.status])],report.event||"suites-combined-order-guide")}
 return <><div className={s.noPrint}>
 {importInfo&&<div className={s.reference}><strong>Latest Event Planner Sweep</strong><span>{importInfo.event}</span><small>{importInfo.manualCount} Manual / Partial Items · {importInfo.componentCount} Component Rows. Review excluded quantities and kitchen notes separately.</small><a href="/suites/event-planner">Open Event Planner <ChevronRight size={15}/></a></div>}
 <section className={s.setup}><div className={s.fieldGrid}><label>Event Name<input maxLength={200} value={event} onChange={e=>{setEvent(e.target.value);setChanged(true)}} placeholder="Enter Event Name"/></label><BufferSelect value={buffer} onChange={n=>{setBuffer(n);setChanged(true)}}/></div>
 <div className={s.totals}><div><strong>{selection.length}</strong><span>Menu Items</span></div><div><strong>{total}</strong><span>Suite Orders</span></div><div><strong>{buffer}%</strong><span>Extra Production</span></div></div>
 <Notes title="How To Enter Nacho Orders"><p>Enter all nacho orders in Loaded Nacho Bar — Base, including upgrades. Then enter only the additional protein orders in the barbacoa and chicken tinga rows. Chili stays included.</p><p>Example: 20 nacho bars, 5 with barbacoa = 20 base + 5 barbacoa add-ons. Do not enter separate chili or cheese component totals again.</p></Notes>
 </section>
 <section className={s.orderPanel}><div className={s.sectionTop}><h2>Menu Items</h2><button className={s.clear} onClick={clear}>Clear All</button></div><SearchField id="event-search" value={query} setValue={setQuery} placeholder="Find A Menu Item"/><label className={s.check}><input type="checkbox" checked={selectedOnly} onChange={e=>setSelectedOnly(e.target.checked)}/> Show Ordered Items Only</label>
 <div className={s.menuHeader}><span>Menu Item</span><span>Suite Orders</span></div>
 <div className={s.menuList}>{visible.map(i=><div className={s.menuRow} key={i.id} data-selected={validQty(orders[i.id])>0}><label htmlFor={"qty-"+i.id}>{i.name}</label><input id={"qty-"+i.id} type="number" inputMode="numeric" min={0} max={100000} step={1} value={orders[i.id]||""} placeholder="0" aria-label={i.name+" suite orders"} onChange={e=>edit(i.id,e.target.value)}/></div>)}{!visible.length&&<p className={s.empty}>No matching menu items.</p>}</div>
 {warning&&<p className={s.error} role="alert">{warning}</p>}<button className={s.primary} onClick={generate}><ClipboardIcon/> Create Combined Order Guide</button><button className={s.clear} onClick={clear}>Clear All Suite Orders</button><p className={s.saved} role="status">{changed?"Draft saved on this device. Generate to update the guide.":report?"Combined guide updated.":"Draft saved on this device."}</p>
 </section></div>
 {report&&<div ref={reportRef} className={s.report}><section className={s.setup}><h2>{report.event||"Combined Order Guide"}</h2><p className={s.reportMeta}>{data.items.filter(i=>report.orders[i.id]>0).length} menu items · {Object.values(report.orders).reduce((a,b)=>a+b,0)} total menu orders · {report.buffer}% extra production</p>{changed&&<p className={s.notice}>Draft has changed. Generate the combined guide again for updated results.</p>}
 <Notes title="Menu Orders">{data.items.filter(i=>report.orders[i.id]>0).map(i=><div className={s.line} key={i.id}><span>{i.name}</span><strong>{report.orders[i.id]}</strong></div>)}</Notes>
 <Actions printName="Print Combined Guide" downloadName="Download CSV" onDownload={exportReport} disabled={changed}/>
 </section><div className={s.sectionTop}><h2>What To Buy</h2><span>{report.rows.filter(r=>r.status==="ready").length} calculated</span></div><p className={s.notice}>{report.rows.filter(r=>r.status!=="ready").length} items require review. Working yields are estimates; do not send unverified purchasing quantities.</p><div className={s.noPrint}><SearchField id="purchase-search" value={buyQuery} setValue={setBuyQuery} placeholder="Find A Purchasing Item"/></div>
 <PurchaseList rows={report.rows} query={buyQuery}/><Notes title="Working Conversion Assumptions">{report.rows.filter(r=>r.assumption).map(r=><p key={r.name}><strong>{r.name}:</strong> {r.assumption}</p>)}{!report.rows.some(r=>r.assumption)&&<p>No working conversion assumptions for the selected items.</p>}</Notes>
 <Notes title="Recipe Notes For This Order">{data.items.filter(i=>report.orders[i.id]>0).map(i=><div key={i.id}><h3>{i.name}</h3>{i.details.filter(d=>!d.rows.length&&d.text).map(d=><p key={d.name}>{d.text}</p>)}</div>)}</Notes>
 <Notes title="Ingredient Quantities Behind This Order">{report.rows.map(r=><div className={s.line} key={r.name}><span>{r.name}<small>{r.used.join("; ")}</small></span><strong>{amounts(r)}</strong></div>)}</Notes></div>}
 </>;
}
function ClipboardIcon(){return <BookOpen size={19}/>}
function amounts(r:Purchase){return Object.entries(r.amounts).map(([u,n])=>kitchen(n,u)).join(" + ")}
function exact(r:Purchase){return Object.entries(r.amounts).map(([u,n])=>n+" "+u).join(" + ")}
function PurchaseList({rows,query}:{rows:Purchase[];query:string}){
 const filtered=rows.filter(r=>match(r.name,query)||match(r.category,query));const cats=[...new Set(filtered.map(r=>r.category))];return <div className={s.purchaseList}>{cats.map(c=><section key={c}><h3>{c}</h3>{filtered.filter(r=>r.category===c).map(r=><div className={s.purchaseRow} key={r.name}><div><strong>{r.name}</strong><small>{r.pack}</small><small>Recipe Needs: {amounts(r)}</small></div><b data-status={r.status}>{r.buy}</b></div>)}</section>)}{!filtered.length&&<p className={s.empty}>No matching purchasing items.</p>}</div>
}
function SingleGuide({items}:{items:MenuItem[]}){
 const [query,setQuery]=useState(""),[id,setId]=useState(items[0].id),[qty,setQty]=useState(1),[buffer,setBuffer]=useState(0);
 const visible=items.filter(i=>match(i.name,query)),item=visible.find(i=>i.id===id)||visible[0],rows=item?single(item,qty,buffer):[];
 function save(){if(!item)return;download([["Menu item",item.name],["Suite orders",qty],["People per order",10],["Extra production %",buffer],["Ingredient","Exact quantity","Unit","Kitchen amount","Used in"],...rows.map(r=>[r.name,r.needed,r.unit,r.kitchen,r.used])],item.name+"-ingredient-list")}
 return <><section className={s.setup+" "+s.noPrint}><label className={s.searchLabel}>Find A Menu Item</label><SearchField id="single-search" value={query} setValue={setQuery} placeholder="Search Menu Items"/><label className={s.fullLabel}>Menu Item<select value={item?.id||""} onChange={e=>setId(e.target.value)}>{visible.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}{!visible.length&&<option value="">No matching menu items</option>}</select></label>
 <div className={s.fieldGrid}><label>Suite Orders<input type="number" min="1" max="100000" step="1" inputMode="numeric" value={qty||""} onChange={e=>setQty(validQty(e.target.value))}/></label><BufferSelect value={buffer} onChange={setBuffer}/></div>
 <div className={s.totals}><div><strong>{qty}</strong><span>Suite Orders</span></div><div><strong>{qty*10}</strong><span>Guests</span></div><div><strong>{buffer}%</strong><span>Extra Production</span></div></div></section>
 {item&&qty>0&&<div className={s.report}><div className={s.sectionTop}><h2>{item.name}</h2><span>{qty} orders</span></div><p className={s.reportMeta}>{qty*10} guests · {buffer}% extra production</p><Actions printName="Print Ingredient List" downloadName="Download CSV" onDownload={save}/>
 <section className={s.ingredients}><header><h3>Ingredients</h3><span>Total Needed</span></header><div>{rows.map((r,i)=><div className={s.line} key={i}><span>{r.name}{r.note&&<small>{r.note}</small>}<small>{r.used}</small></span><strong>{r.kitchen}</strong></div>)}</div></section><p className={s.saved}>Weight and volume stay separate. Kitchen counts round up; CSV retains exact unrounded quantities.</p>
 {item.details.filter(d=>!d.rows.length&&d.text).map((d,i)=><Notes key={i} title={d.name}><p>{d.text}</p></Notes>)}
 <h2 className={s.detailsTitle}>Recipe Details</h2>{item.details.filter(d=>d.rows.length).map((d,i)=><Notes title={d.name} key={i}><p>{d.text.replace(/Showing [\d.,]+ × original batch\./,"Reference quantities for one suite order.")}</p>{qty!==1||buffer!==0?<p className={s.saved}>Scaled component detail uses the displayed source batch ratio; use the exact ingredient list for purchasing.</p>:null}<div className={s.componentHeader}><span>Ingredient</span><span>Scaled / Original</span></div>{d.rows.slice(1).map((r,i)=><div className={s.line} key={i}><span>{r[0]}</span><strong>{componentScale(r[2]||"",d.text,qty*(1+buffer/100),r[1]||"")}<small>Source: {r[2]}</small></strong></div>)}</Notes>)}</div>}
 </>;
}
