// One atomically replaced, device-local handoff, shared by both calculators.
export const SWEEP_STORAGE="stadiumops-suites-event-planner-v1";
export const PREP_DRAFT_STORAGE="stadiumops-suites-prep-draft-v1";
export const ORDER_DRAFT_STORAGE="stadiumops-suites-order-guide-draft-v1";
export const SWEEP_RESET_STORAGE="stadiumops-suites-event-planner-reset-v1";
export type SweepTransfer={id:string;event:string;date:string;buffer:0|5|10;prepOrders:Record<string,number>;orderOrders:Record<string,number>;manualCount:number;componentCount:number;generatedAt:string};
export type SweepLine={id:string;name:string;category:string;qty:number;page:number};
export type SweepReport={date:string;time:string;reportDate:string;eventKey:string;fullScope:boolean;pageCount:number;hasNotes:boolean;rows:SweepLine[]};
export type SweepArchive={latest:SweepTransfer;history:SweepSnapshot[]};
export type SweepSnapshot={report:SweepReport;transfer:SweepTransfer;choices:Record<string,Choice>};
export type Choice={target:string;qty:number;review:boolean};
export const choiceKey=(line:SweepLine)=>line.id+":"+line.name.trim().toLowerCase();
export function readTransfer():SweepTransfer|null{
 try{const d=JSON.parse(localStorage.getItem(SWEEP_STORAGE)||"null")?.latest;if(!d||typeof d.id!=="string"||typeof d.event!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||![0,5,10].includes(d.buffer)||!d.prepOrders||!d.orderOrders)return null;return d;}catch{return null}
}
export function rowChanges(previous:SweepReport,current:SweepReport){
 const a=new Map(previous.rows.map(r=>[choiceKey(r),r])),b=new Map(current.rows.map(r=>[choiceKey(r),r]));
 return [...new Set([...a.keys(),...b.keys()])].flatMap(key=>{const old=a.get(key),now=b.get(key),before=old?.qty||0,after=now?.qty||0;return before===after?[]:[{id:(now||old)!.id,name:(now||old)!.name,before,after,delta:after-before}]}).sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta)||x.name.localeCompare(y.name));
}

// Only the event archive and drafts that originated in it are eligible for deletion.
// Never clear the origin's whole localStorage: unrelated StadiumOps data shares it.
type Store=Pick<Storage,"getItem"|"setItem"|"removeItem">;
export function readSweepHistory(store:Store=localStorage):SweepSnapshot[]{
 try{const d=JSON.parse(store.getItem(SWEEP_STORAGE)||"null") as SweepArchive|null;return Array.isArray(d?.history)?d.history.filter(x=>x?.report?.rows?.length&&typeof x?.report?.eventKey==="string"&&x?.transfer?.id&&x?.choices).slice(0,24):[];}catch{return []}
}
export function deleteSweepData(eventKey:string|null,store:Store=localStorage){
 const history=readSweepHistory(store),all=eventKey===null;
 const removed=all?history:history.filter(x=>x.report.eventKey===eventKey);
 if(!all&&!removed.length)return history;
 const kept=all?[]:history.filter(x=>x.report.eventKey!==eventKey);
 const removedIds=new Set(removed.map(x=>x.transfer.id));
 const drafts=[PREP_DRAFT_STORAGE,ORDER_DRAFT_STORAGE].filter(key=>{
  try{const d=JSON.parse(store.getItem(key)||"null");return typeof d?.importedId==="string"&&!!d.importedId&&(all||removedIds.has(d.importedId));}catch{return false;}
 });
 const keys=[SWEEP_STORAGE,...drafts,SWEEP_RESET_STORAGE];
 const before=keys.map(key=>[key,store.getItem(key)] as const);
 try{
  if(kept.length)store.setItem(SWEEP_STORAGE,JSON.stringify({latest:kept[0].transfer,history:kept} satisfies SweepArchive));
  else store.removeItem(SWEEP_STORAGE);
  for(const key of drafts)store.removeItem(key);
  // No event information is stored in the reset notice. It only invalidates
  // older mounted calculator/planner tabs so they do not resurrect deleted data.
  store.setItem(SWEEP_RESET_STORAGE,Date.now()+":"+Math.random().toString(36).slice(2));
 }catch(err){
  for(const [key,value] of before){try{if(value===null)store.removeItem(key);else store.setItem(key,value);}catch{/* report the original failure */}}
  throw err;
 }
 return kept;
}
export function watchSweepReset(){
 const marker=()=>{try{return localStorage.getItem(SWEEP_RESET_STORAGE);}catch{return null;}};
 const initial=marker();
 const onStorage=(e:StorageEvent)=>{if(e.key===SWEEP_RESET_STORAGE&&e.newValue!==initial)window.location.reload();};
 const onShow=(e:PageTransitionEvent)=>{if(e.persisted&&marker()!==initial)window.location.reload();};
 window.addEventListener("storage",onStorage);window.addEventListener("pageshow",onShow);
 return ()=>{window.removeEventListener("storage",onStorage);window.removeEventListener("pageshow",onShow);};
}
