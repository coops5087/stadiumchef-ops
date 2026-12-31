import "server-only";
import {createHash} from "node:crypto";
import {get,put,list,BlobPreconditionFailedError} from "@vercel/blob";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {ACTIVE_ACCOUNT,ITEM_ID,VISIT_ID,MAX_TASTINGS,type Visit,type VisitSummary,type Tasting,type TastingInput} from "./regional-types";

type StoredTasting=Tasting & {photoHash:string};
type StoredVisit=Omit<Visit,"items"> & {items:StoredTasting[]};
const access={access:"private" as const};
const base="regional/"+ACTIVE_ACCOUNT+"/";
const visitPath=(id:string)=>base+"visits/"+id+".json";
const photoPath=(visit:string,item:string,hash:string)=>base+"photos/"+visit+"/"+item+"/"+hash+".jpg";
export class RegionalError extends Error {constructor(message:string,public status=400){super(message);}}
export function cleanText(value:unknown,max:number,label:string,required=true){
 if(typeof value!=="string"||value.length>max||(required&&!value.trim()))throw new RegionalError("Enter a valid "+label+".");
 return value.trim();
}
export function validVisitId(id:unknown):id is string{return typeof id==="string"&&VISIT_ID.test(id);}
export function validItemId(id:unknown):id is string{return typeof id==="string"&&ITEM_ID.test(id);}
function iso(v:unknown){return typeof v==="string"&&Number.isFinite(Date.parse(v));}
function validate(value:unknown,id:string):StoredVisit {
 const v=value as StoredVisit;
 if(!v||v.id!==id||v.account!==ACTIVE_ACCOUNT||!iso(v.createdAt)||!iso(v.updatedAt)||(v.submittedAt!==null&&!iso(v.submittedAt))||typeof v.title!=="string"||v.title.length>140||typeof v.lead!=="string"||v.lead.length>100||!Number.isSafeInteger(v.revision)||v.revision<0||!Array.isArray(v.items)||v.items.length>MAX_TASTINGS||new Set(v.items.map(i=>i.id)).size!==v.items.length||!v.items.every(i=>validItemId(i.id)&&typeof i.food==="string"&&i.food.length>0&&i.food.length<=140&&typeof i.location==="string"&&i.location.length>0&&i.location.length<=140&&typeof i.taster==="string"&&i.taster.length>0&&i.taster.length<=120&&typeof i.notes==="string"&&i.notes.length<=2000&&iso(i.createdAt)&&typeof i.photo==="boolean"&&typeof i.photoHash==="string"&&(i.photo?/^[a-f0-9]{64}$/.test(i.photoHash):i.photoHash==="")))throw Error("Invalid regional visit storage");
 return v;
}
function safe(v:StoredVisit):Visit{return {...v,items:v.items.map(({photoHash:_,...item})=>item)};}
function summary(v:StoredVisit):VisitSummary{
 const {items,...rest}=safe(v);
 return {...rest,count:items.length,foods:[...new Set(items.map(i=>i.food))],search:items.map(i=>[i.food,i.location,i.taster,i.notes].join(" ")).join(" ")};
}
async function read(id:string){
 const result=await get(visitPath(id),{...access,useCache:false});
 if(!result)return null;
 if(result.statusCode!==200)throw Error("Unable to read visit");
 return validate(await new Response(result.stream).json(),id);
}
export async function getVisit(id:string){
 const v=await read(id);if(!v)throw new RegionalError("Visit was not found.",404);return safe(v);
}
export async function listVisits(cursor?:string,query=""){
 // Reverse-time IDs make the most recent visits appear first. Only read one
 // page normally; a search scans pages as requested instead of polling.
 const out:VisitSummary[]=[];let next=cursor;let hasMore=false;let examined=0;
 const term=query.trim().toLowerCase();
 do{
  const page=await list({prefix:base+"visits/",limit:20,cursor:next});
  const ids=page.blobs.map(b=>b.pathname.slice((base+"visits/").length,-5)).filter(validVisitId);
  for(let i=0;i<ids.length;i+=5){
   const visits=await Promise.all(ids.slice(i,i+5).map(read));
   for(const v of visits){if(!v)continue;const item=summary(v);const searchable=[item.title,item.lead,item.createdAt,item.submittedAt,item.search,...item.foods].join(" ").toLowerCase();if(!term||searchable.includes(term))out.push(item);}
  }
  examined+=page.blobs.length;next=page.cursor;hasMore=page.hasMore;
 }while(term&&out.length===0&&hasMore&&next&&examined<100);
 return {visits:out.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(({search:_,...v})=>v),cursor:hasMore?next:null};
}
export async function createVisit(id:string,title:string,lead:string){
 const prior=await read(id);if(prior){if(prior.title!==title||prior.lead!==lead)throw new RegionalError("Visit already exists. Reopen your visit.",409);return safe(prior);}
 const now=new Date().toISOString();
 const v:StoredVisit={id,account:ACTIVE_ACCOUNT,title,lead,createdAt:now,updatedAt:now,submittedAt:null,revision:0,items:[]};
 try{await put(visitPath(id),JSON.stringify(v),{...access,contentType:"application/json",allowOverwrite:false,cacheControlMaxAge:60});return safe(v);}
 catch(e){if(e instanceof BlobPreconditionFailedError||e instanceof Error&&/already exists/i.test(e.message)){const p=await read(id);if(p&&p.title===title&&p.lead===lead)return safe(p);}throw e;}
}
async function modify(id:string,revision:number,work:(v:StoredVisit)=>StoredVisit|null){
 for(let attempt=0;attempt<8;attempt++){
  try{
   const old=await readBackupBlobForWrite(visitPath(id));if(!old)throw new RegionalError("Visit was not found.",404);
   const v=validate(old.data,id),next=work(v);
   if(!next)return safe(v); // Idempotent retry.
   if(v.revision!==revision)throw new RegionalError("This visit was updated elsewhere. Reload the visit before saving your changes.",409);
   if(v.submittedAt)throw new RegionalError("This visit has already been submitted.",409);
   next.revision=v.revision+1;next.updatedAt=new Date().toISOString();
   await put(visitPath(id),JSON.stringify(next),{...access,contentType:"application/json",ifMatch:old.etag,allowOverwrite:true,cacheControlMaxAge:60});
   return safe(next);
  }catch(e){if(e instanceof BlobPreconditionFailedError){await pauseBackupRetry(attempt);continue;}throw e;}
 }
 throw new RegionalError("Visit is busy. Please try again.",409);
}
export async function saveTasting(id:string,revision:number,input:TastingInput,photo:Uint8Array|null,removePhoto:boolean){
 const visit=await read(id);if(!visit)throw new RegionalError("Visit was not found.",404);
 if(visit.submittedAt)throw new RegionalError("This visit has already been submitted.",409);
 const existing=visit.items.find(i=>i.id===input.id);
 const hash=photo?createHash("sha256").update(photo).digest("hex"):(removePhoto?"":existing?.photoHash||"");
 if(photo){
  try{await put(photoPath(id,input.id,hash),Buffer.from(photo),{...access,contentType:"image/jpeg",allowOverwrite:false,cacheControlMaxAge:3600});}
  catch(e){if(!(e instanceof BlobPreconditionFailedError||e instanceof Error&&/already exists/i.test(e.message)))throw e;}
 }
 return modify(id,revision,v=>{
  const old=v.items.find(i=>i.id===input.id);
  const finalHash=photo?hash:(removePhoto?"":old?.photoHash||"");
  if(old&&old.food===input.food&&old.location===input.location&&old.taster===input.taster&&old.notes===input.notes&&old.photoHash===finalHash)return null;
  if(!old&&v.items.length>=MAX_TASTINGS)throw new RegionalError("This visit has reached the maximum of "+MAX_TASTINGS+" tastings.");
  const item:StoredTasting={...input,createdAt:old?.createdAt||new Date().toISOString(),photo:!!finalHash,photoHash:finalHash};
  return {...v,items:old?v.items.map(i=>i.id===input.id?item:i):[...v.items,item]};
 });
}
export async function submitVisit(id:string,revision:number){
 return modify(id,revision,v=>{
  if(v.submittedAt)return null;
  if(!v.items.length)throw new RegionalError("Save at least one tasting before submitting.");
  return {...v,submittedAt:new Date().toISOString()};
 });
}
export async function regionalPhoto(visitId:string,itemId:string){
 const v=await read(visitId);const item=v?.items.find(i=>i.id===itemId);
 return item?.photo?get(photoPath(visitId,itemId,item.photoHash),access):null;
}
