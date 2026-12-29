import "server-only";
import {get,list,put,BlobPreconditionFailedError} from "@vercel/blob";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {BackupError,createBackupRecord,advanceBackupRecord} from "./backup-product-model";
import {isBackupRecord} from "./backup-product-store";
import {validBackupDate,validBackupId,type BackupEvent,type BackupEventLedger,type BackupEventHistory,type BackupPublicEvent,type BackupCreate,type BackupTransition,type BackupResult} from "./backup-product-types";

const root="concessions-backup-product-requests/";
const currentPath=root+"events-current.json";
const archives=root+"event-archives/";
const access={access:"private" as const};
const validTime=(x:unknown):x is string=>typeof x==="string"&&!Number.isNaN(Date.parse(x));
function checked(data:unknown):BackupEventLedger {
  if(!data||typeof data!=="object")throw Error("Invalid event ledger");
  const row=data as BackupEventLedger,e=row.event;
  if(!e||!validBackupId(e.id)||!validBackupDate(e.date)||typeof e.name!=="string"||!e.name.trim()||e.name.length>100||!validTime(e.openedAt)||
      (e.closedAt!==undefined&&(!validTime(e.closedAt)||e.closedAt<e.openedAt))||!Array.isArray(row.records)||
      !row.records.every(r=>isBackupRecord(r,e.date)&&r.eventId===e.id)||new Set(row.records.map(r=>r.id)).size!==row.records.length)throw Error("Invalid event ledger");
  return row;
}
async function readPath(path:string){
  const result=await get(path,{...access,useCache:false});
  if(!result)return null;
  if(result.statusCode!==200)throw Error("Unable to read event history");
  return checked(await new Response(result.stream).json());
}
export async function activeBackupEvent(){const row=await readPath(currentPath);return row&&!row.event.closedAt?row:null;}
export async function publicBackupEvent():Promise<BackupPublicEvent|null>{
  const row=await activeBackupEvent();if(!row)return null;
  const {id,name,date}=row.event;return {id,name,date};
}
function summary(row:BackupEventLedger):BackupEventHistory {
  const {id,name,date,closedAt}=row.event;
  return {id,name,date,closedAt,total:row.records.length,outstanding:row.records.filter(r=>r.status!=="delivered").length};
}
// The archive key carries only presentation metadata so the history library can list
// event names, dates and counts without downloading every archived request ledger.
function archivePath(row:BackupEventLedger){
  const s=summary(row);if(!s.closedAt)throw Error("Cannot archive an open event");
  return archives+s.id+"/"+s.date+"~"+Date.parse(s.closedAt)+"~"+s.total+"~"+s.outstanding+"~"+Buffer.from(s.name,"utf8").toString("base64url")+".json";
}
function archiveSummary(path:string):BackupEventHistory|null {
  if(!path.startsWith(archives))return null;
  const [id,file,...rest]=path.slice(archives.length).split("/");
  if(rest.length||!validBackupId(id))return null;
  const match=file?.match(/^(20\d\d-\d\d-\d\d)~(\d+)~(\d+)~(\d+)~([\w-]+)\.json$/);
  if(!match||!validBackupDate(match[1]))return null;
  const name=Buffer.from(match[5],"base64url").toString("utf8"),time=new Date(Number(match[2])),total=Number(match[3]),outstanding=Number(match[4]);
  if(!name.trim()||name.length>100||!Number.isFinite(time.valueOf())||!Number.isSafeInteger(total)||!Number.isSafeInteger(outstanding)||outstanding>total)return null;
  return {id,name,date:match[1],closedAt:time.toISOString(),total,outstanding};
}
async function archiveClosed(row:BackupEventLedger){
  const path=archivePath(row);
  try {await put(path,JSON.stringify(row),{...access,contentType:"application/json",cacheControlMaxAge:60,allowOverwrite:false});}
  catch(err){
    if(!(err instanceof BlobPreconditionFailedError)&&!(err instanceof Error&&/already exists/i.test(err.message)))throw err;
    const saved=await readPath(path);
    if(!saved||JSON.stringify(saved)!==JSON.stringify(row))throw Error("Event archive does not match the closed ledger");
  }
}
async function archivedById(id:string){
  if(!validBackupId(id))throw new BackupError("Choose a valid event.");
  const result=await list({prefix:archives+id+"/",limit:10});
  const paths=result.blobs.filter(b=>archiveSummary(b.pathname)?.id===id);
  if(paths.length>1||result.hasMore)throw Error("Duplicate event archive");
  if(!paths.length)return null;
  const row=await readPath(paths[0].pathname);
  if(!row||row.event.id!==id||!row.event.closedAt)throw Error("Invalid closed event archive");
  return row;
}
export async function readBackupEvent(id:string){
  if(!validBackupId(id))throw new BackupError("Choose a valid event.");
  const current=await readPath(currentPath);
  if(current?.event.id===id)return current;
  const row=await archivedById(id);
  if(!row)throw new BackupError("Event not found.",404);
  return row;
}
export async function backupEventHistory(){
  const events=new Map<string,BackupEventHistory>();let cursor:string|undefined;
  do {
    const page=await list({prefix:root,limit:1000,cursor});
    for(const blob of page.blobs){
      const archive=archiveSummary(blob.pathname);
      if(archive){events.set(archive.id,archive);continue;}
      const relative=blob.pathname.slice(root.length);
      const match=relative.match(/^(20\d\d-\d\d-\d\d)\.json$/);
      if(match&&validBackupDate(match[1]))events.set("legacy:"+match[1],{id:"legacy:"+match[1],name:"Previous Requests",date:match[1],legacy:true});
    }
    cursor=page.hasMore?page.cursor:undefined;
    if(page.hasMore&&!cursor)throw Error("Incomplete event history listing");
  }while(cursor);
  const current=await readPath(currentPath);
  if(current?.event.closedAt)events.set(current.event.id,summary(current));
  return [...events.values()].sort((a,b)=>b.date.localeCompare(a.date)||(b.closedAt||"").localeCompare(a.closedAt||"")||a.name.localeCompare(b.name));
}
// All active requests and the open/close state share the same CAS-protected blob.
// A new event cannot replace a closed event until its immutable snapshot is saved.
async function changeCurrent<T>(work:(row:BackupEventLedger|null)=>Promise<{next:BackupEventLedger|null;value:T}>):Promise<T>{
  for(let attempt=0;attempt<10;attempt++){
    let creating=false;
    try{
      const version=await readBackupBlobForWrite(currentPath),old=version?checked(version.data):null;
      const {next,value}=await work(old);
      if(next===old)return value;
      if(!next)throw Error("Cannot delete an event ledger");
      creating=!version;
      await put(currentPath,JSON.stringify(next),{...access,contentType:"application/json",cacheControlMaxAge:60,
        ...(version?{ifMatch:version.etag,allowOverwrite:true}:{allowOverwrite:false})});
      return value;
    }catch(err){
      if(err instanceof BlobPreconditionFailedError||(creating&&err instanceof Error&&/already exists/i.test(err.message))){await pauseBackupRetry(attempt);continue;}
      throw err;
    }
  }
  throw new BackupError("The tracker is busy. Try again in a moment.",409);
}
export async function openBackupEvent(body:Record<string,unknown>){
  const id=body.id,date=body.date,name=typeof body.name==="string"?body.name.trim().replace(/[\x00-\x1f\x7f]/g," ").replace(/\s+/g," "):"";
  if(!validBackupId(id)||!validBackupDate(date)||!name||name.length>100)throw new BackupError("Enter an event name and valid event date.");
  return changeCurrent(async old=>{
    if(old?.event.id===id&&!old.event.closedAt&&old.event.name===name&&old.event.date===date)return {next:old,value:old};
    if(old&&!old.event.closedAt)throw new BackupError("Close the current event before opening another.",409);
    if(old?.event.id===id||await archivedById(id))throw new BackupError("This event has already been closed. Open a new event.",409);
    if(old)await archiveClosed(old);
    const next={event:{id,name,date,openedAt:new Date().toISOString()},records:[]};
    return {next,value:next};
  });
}
export async function closeBackupEvent(id:unknown,confirmOutstanding:unknown){
  if(!validBackupId(id))throw new BackupError("Choose a valid event.");
  const closed=await changeCurrent(async old=>{
    if(!old||old.event.id!==id)throw new BackupError("The active event has changed. Refresh the tracker.",409);
    if(old.event.closedAt)return {next:old,value:old};
    const outstanding=old.records.filter(r=>r.status!=="delivered").length;
    if(outstanding&&confirmOutstanding!==true)throw new BackupError(outstanding+" outstanding request(s). Confirm closing to preserve their current statuses.",409);
    const next={...old,event:{...old.event,closedAt:new Date().toISOString()}};
    return {next,value:next};
  });
  // If the archive service is temporarily unavailable, the closed ledger still
  // remains accessible in history; the next open retries archiving before replacement.
  let archivePending=false;
  try{await archiveClosed(closed);}catch(err){archivePending=true;console.warn("Backup event archive pending",err instanceof Error?err.name:"Unknown error");}
  return {ledger:closed,archivePending};
}
function sameEvent(row:BackupEventLedger,input:BackupCreate|BackupTransition){return row.event.id===input.eventId&&row.event.date===input.date;}
export async function requestForEvent(input:BackupCreate):Promise<BackupResult&{changed:boolean}>{
  if(!input.eventId)throw new BackupError("Refresh Backup Product Request to use the open event.",409);
  return changeCurrent(async old=>{
    // Retrying a previously saved request after closure must return its original
    // receipt, never create a duplicate in the next event.
    const row=old&&sameEvent(old,input)?old:await archivedById(input.eventId!);
    if(!row||!sameEvent(row,input))throw new BackupError("The event has changed. Refresh and submit to the current event.",409);
    if(row.event.closedAt||row!==old){
      const record=row.records.find(r=>r.id===input.id);
      if(record&&(Object.keys(input) as (keyof BackupCreate)[]).every(k=>record[k]===input[k]))return {next:old,value:{record,records:row.records,changed:false}};
      throw new BackupError("This event is closed. Wait for management to open an event.",409);
    }
    const records=createBackupRecord(row.records,input);
    const record=records.find(r=>r.id===input.id)!;
    return {next:records===row.records?row:{...row,records},value:{record,records,changed:records!==row.records}};
  });
}
export async function transitionForEvent(input:BackupTransition):Promise<BackupResult&{changed:boolean}>{
  return changeCurrent(async old=>{
    if(!old||!sameEvent(old,input)||old.event.closedAt)throw new BackupError("This event is closed or no longer active. History is read-only.",409);
    const records=advanceBackupRecord(old.records,input);
    return {next:records===old.records?old:{...old,records},value:{record:records.find(r=>r.id===input.id)!,records,changed:records!==old.records}};
  });
}
