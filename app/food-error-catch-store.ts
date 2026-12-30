import "server-only";
import {createHash} from "node:crypto";
import {get,put,BlobPreconditionFailedError} from "@vercel/blob";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {catchId,type CatchInput,type FoodCatch} from "./food-error-catch-types";

const ledger="food-error-catches/reports.json";
const access={access:"private" as const};
type StoredCatch=FoodCatch & {photoHash:string};
export class CatchError extends Error{constructor(message:string,public status=400){super(message);}}
export function cleanCatchText(input:unknown,max:number,label:string){
 if(typeof input!=="string"||input.length>max||!input.trim())throw new CatchError("Enter a valid "+label+".");
 return input.trim();
}
function validRecord(value:unknown):value is StoredCatch{
 if(!value||typeof value!=="object")return false;
 const r=value as StoredCatch;
 return catchId(r.id)&&typeof r.name==="string"&&!!r.name.trim()&&r.name.length<=100&&typeof r.location==="string"&&!!r.location.trim()&&r.location.length<=150&&typeof r.description==="string"&&!!r.description.trim()&&r.description.length<=2000&&typeof r.createdAt==="string"&&Number.isFinite(Date.parse(r.createdAt))&&typeof r.photo==="boolean"&&typeof r.photoHash==="string"&&(r.photo?/^[a-f0-9]{64}$/.test(r.photoHash):r.photoHash==="");
}
function validate(data:unknown):StoredCatch[]{
 const records=(data as {records?:unknown})?.records;
 if(!Array.isArray(records)||!records.every(validRecord)||new Set(records.map(r=>r.id)).size!==records.length)throw Error("Invalid food catch ledger");
 return records;
}
function safe({photoHash:_,...record}:StoredCatch):FoodCatch{return record;}
async function read(){
 const result=await get(ledger,{...access,useCache:false});
 if(!result)return [];
 if(result.statusCode!==200)throw Error("Unable to read food catches");
 return validate(await new Response(result.stream).json());
}
const photoPath=(id:string,hash:string)=>"food-error-catches/photos/"+id+"/"+hash+".jpg";
export async function listCatches(){
 return (await read()).map(safe).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export async function createCatch(input:CatchInput,photo:Uint8Array|null){
 const hash=photo?createHash("sha256").update(photo).digest("hex"):"";
 const matches=(r:StoredCatch)=>r.name===input.name&&r.location===input.location&&r.description===input.description&&r.photoHash===hash;
 const prior=(await read()).find(r=>r.id===input.id);
 if(prior){if(!matches(prior))throw new CatchError("Report ID already used. Start a new report.",409);return safe(prior);}
 if(photo){
  try{await put(photoPath(input.id,hash),Buffer.from(photo),{...access,contentType:"image/jpeg",allowOverwrite:false,cacheControlMaxAge:3600});}
  catch(e){if(!(e instanceof BlobPreconditionFailedError||e instanceof Error&&/already exists/i.test(e.message)))throw e;}
 }
 const record:StoredCatch={...input,photo:!!photo,photoHash:hash,createdAt:new Date().toISOString()};
 for(let attempt=0;attempt<10;attempt++){
  let creating=false;
  try{
   const old=await readBackupBlobForWrite(ledger),rows=old?validate(old.data):[];
   const previous=rows.find(r=>r.id===input.id);
   if(previous){if(!matches(previous))throw new CatchError("Report ID already used. Start a new report.",409);return safe(previous);}
   creating=!old;
   await put(ledger,JSON.stringify({records:[record,...rows]}),{...access,contentType:"application/json",cacheControlMaxAge:60,...(old?{ifMatch:old.etag,allowOverwrite:true}:{allowOverwrite:false})});
   return safe(record);
  }catch(e){
   if(e instanceof BlobPreconditionFailedError||(creating&&e instanceof Error&&/already exists/i.test(e.message))){await pauseBackupRetry(attempt);continue;}
   throw e;
  }
 }
 throw new CatchError("Unable to save yet. Please retry.",409);
}
export async function catchPhoto(id:string){
 const report=(await read()).find(r=>r.id===id);
 return report?.photo?get(photoPath(id,report.photoHash),access):null;
}
