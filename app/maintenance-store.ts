import "server-only";
import {createHash} from "node:crypto";
import {get,put,BlobPreconditionFailedError} from "@vercel/blob";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {LEGACY_AREAS,validId,type WorkOrder,type HistoricalStatus} from "./maintenance-types";
const LEDGER="maintenance-requests/work-orders.json";
const privateAccess={access:"private" as const};
type StoredOrder=Omit<WorkOrder,"status"> & {status:HistoricalStatus;area?:string;photoHash:string};
export class MaintenanceError extends Error { constructor(message:string,public status=400){super(message);} }
export function clean(v:unknown,max:number,label:string,required=false) {
 if(typeof v!=="string"||v.length>max||(required&&!v.trim()))throw new MaintenanceError("Enter a valid "+label+".");
 return v.trim();
}
function isOrder(value:unknown):value is StoredOrder {
 if(!value||typeof value!=="object")return false;
 const r=value as StoredOrder;
 return validId(r.id)&&(r.area===undefined||LEGACY_AREAS.includes(r.area))&&typeof r.location==="string"&&!!(r.location.trim()||r.area)&&typeof r.equipment==="string"&&typeof r.description==="string"&&typeof r.createdAt==="string"&&Number.isFinite(Date.parse(r.createdAt))&&["open","progress","fixed"].includes(r.status)&&typeof r.photo==="boolean"&&typeof r.photoHash==="string"&&(!r.photo?r.photoHash==="":/^[a-f0-9]{64}$/.test(r.photoHash))&&Array.isArray(r.updates)&&r.updates.length>0&&r.updates.at(-1)?.status===r.status&&r.updates.every(u=>u&&["open","progress","fixed"].includes(u.status)&&typeof u.at==="string"&&Number.isFinite(Date.parse(u.at))&&typeof u.by==="string"&&typeof u.note==="string");
}
function validated(data:unknown):StoredOrder[]{
 const rows=(data as {records?:unknown})?.records;
 if(!Array.isArray(rows)||!rows.every(isOrder)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("Invalid maintenance ledger");
 return rows;
}
// Legacy records remain untouched on disk. Show unfinished work as Open and
// retain the original work-started timestamp and notes in its audit history.
function safe({photoHash:_,area,...record}:StoredOrder):WorkOrder{
 const location=area&&area!=="Other"&&record.location&&record.location!==area?area+" · "+record.location:record.location||area||"";
 return {...record,location,status:record.status==="fixed"?"fixed":"open"};
}
async function read(){
 const result=await get(LEDGER,{...privateAccess,useCache:false});
 if(!result)return [];
 if(result.statusCode!==200)throw Error("Unable to read maintenance ledger");
 return validated(await new Response(result.stream).json());
}
export async function maintenanceOrders(){return (await read()).map(safe);}
async function mutate(id:string,transform:(rows:StoredOrder[])=>StoredOrder[]){
 for(let i=0;i<10;i++){
  let creating=false;
  try{
   const old=await readBackupBlobForWrite(LEDGER),rows=old?validated(old.data):[];
   const next=transform(rows),record=next.find(r=>r.id===id);
   if(!record)throw new MaintenanceError("Work order not found.",404);
   if(next!==rows){
    creating=!old;
    await put(LEDGER,JSON.stringify({records:next}),{...privateAccess,contentType:"application/json",cacheControlMaxAge:60,...(old?{ifMatch:old.etag,allowOverwrite:true}:{allowOverwrite:false})});
   }
   return safe(record);
  }catch(e){
   if(e instanceof BlobPreconditionFailedError||(creating&&e instanceof Error&&/already exists/i.test(e.message))){await pauseBackupRetry(i);continue;}
   throw e;
  }
 }
 throw new MaintenanceError("Unable to save yet. Please retry.",409);
}
const photoPath=(id:string,hash:string)=>"maintenance-requests/photos/"+id+"/"+hash+".jpg";
export async function createOrder(input:{id:string;area?:string;location:string;equipment:string;description:string},photo:Uint8Array|null) {
 const hash=photo?createHash("sha256").update(photo).digest("hex"):"";
 const matches=(r:StoredOrder)=>r.area===input.area&&r.location===input.location&&r.equipment===input.equipment&&r.description===input.description&&r.photoHash===hash;
 const previous=(await read()).find(r=>r.id===input.id);
 if(previous){if(!matches(previous))throw new MaintenanceError("Request identifier already used. Start a new report.",409);return safe(previous);}
 if(photo){
  try{await put(photoPath(input.id,hash),Buffer.from(photo),{...privateAccess,contentType:"image/jpeg",allowOverwrite:false,cacheControlMaxAge:3600});}
  catch(e){if(!(e instanceof Error&&(/already exists/i.test(e.message)||e instanceof BlobPreconditionFailedError)))throw e;}
 }
 const at=new Date().toISOString();
 const record:StoredOrder={...input,photo:!!photo,photoHash:hash,status:"open",createdAt:at,updates:[{status:"open",at,by:"",note:""}]};
 return mutate(input.id,rows=>{
  const prior=rows.find(r=>r.id===input.id);
  if(prior){if(!matches(prior))throw new MaintenanceError("Request identifier already used. Start a new report.",409);return rows;}
  return [record,...rows];
 });
}
export async function updateOrder(id:string,status:"fixed",by:string,note:string){
 return mutate(id,rows=>{
  const row=rows.find(r=>r.id===id);
  if(!row)throw new MaintenanceError("Work order not found.",404);
  if(row.status===status)return rows; // idempotent retry
  if(status!=="fixed")throw new MaintenanceError("Choose a valid work order status.");
  return rows.map(r=>r.id===id?{...r,status,updates:[...r.updates,{status,at:new Date().toISOString(),by,note}]}:r);
 });
}
export async function maintenancePhoto(id:string){
 const row=(await read()).find(r=>r.id===id);
 if(!row?.photo)return null;
 return get(photoPath(row.id,row.photoHash),privateAccess);
}

