import "server-only";
import {createHash} from "node:crypto";
import {get,put,list,BlobPreconditionFailedError} from "@vercel/blob";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {validVisitId,RegionalError,cleanText} from "./regional-store";
import {IPOE_TEMPLATE} from "./ipoe-template";
import {IPOE_MODE,IPOE_VERSION,accountId,stats,auditSummary,isFinding,emptyAnswer,type Audit,type Answer,type ActionItem,type AccountId,type AuditSummary,type Completion,type Rating} from "./ipoe-model";

type StoredAnswer=Answer & {photoHash:string};
type StoredAudit=Omit<Audit,"answers"> & {answers:Record<string,StoredAnswer>};
const access={access:"private" as const};
const prefix=(account:AccountId)=>"regional/"+account+"/ipoe/";
const auditPath=(account:AccountId,id:string)=>prefix(account)+"audits/"+id+".json";
const photoPath=(account:AccountId,id:string,key:string,hash:string)=>prefix(account)+"photos/"+id+"/"+key+"/"+hash+".jpg";
const checkKeys=new Set([...IPOE_TEMPLATE.checks.map(c=>c.id),...IPOE_TEMPLATE.gates.map(g=>g.id)]);
export const validMeasure=(key:unknown):key is string=>typeof key==="string"&&checkKeys.has(key);
const gateKey=(key:string)=>key.startsWith("gate-");
const isIso=(v:unknown):v is string=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export const validDate=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T12:00:00Z"))&&new Date(v+"T12:00:00Z").toISOString().slice(0,10)===v;
const isText=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const validCompletion=(v:unknown):v is Completion=>v===null||v==="Yes"||v==="No";
const validRating=(v:unknown):v is Rating=>v===null||v===1||v===2||v===3||v===4||v===5;
const validStatus=(v:unknown):v is ActionItem["status"]=>v==="Open"||v==="In Progress"||v==="Closed";
const validDateOrEmpty=(v:unknown)=>v===""||validDate(v);
function validAnswer(v:unknown):v is StoredAnswer{
 const a=v as StoredAnswer;
 return !!a&&validCompletion(a.completion)&&validRating(a.rating)&&isText(a.location,160)&&isText(a.notes,2000)&&typeof a.photo==="boolean"&&typeof a.photoHash==="string"&&(a.photo?/^[a-f0-9]{64}$/.test(a.photoHash):a.photoHash==="")&&isIso(a.updatedAt);
}
function validAction(v:unknown):v is ActionItem{
 const a=v as ActionItem;
 return !!a&&isText(a.finding,2000)&&isText(a.action,2000)&&isText(a.owner,120)&&validDateOrEmpty(a.dueDate)&&isText(a.evidence,1000)&&validDateOrEmpty(a.validationDate)&&isText(a.verifiedBy,120)&&validStatus(a.status)&&isText(a.notes,2000)&&isIso(a.updatedAt);
}
function readValidated(raw:unknown,account:AccountId,id:string):StoredAudit{
 const v=raw as StoredAudit;
 if(!v||v.id!==id||v.account!==account||v.version!==IPOE_VERSION||!["binary","rating","both"].includes(v.mode)||!isText(v.period,140)||!isText(v.reviewer,120)||!v.reviewer.trim()||!validDate(v.auditDate)||!isText(v.overallNotes,3000)||!isIso(v.createdAt)||!isIso(v.updatedAt)||(v.submittedAt!==null&&!isIso(v.submittedAt))||!Number.isSafeInteger(v.revision)||v.revision<0||!v.answers||typeof v.answers!=="object"||Array.isArray(v.answers)||!Object.entries(v.answers).every(([key,a])=>validMeasure(key)&&validAnswer(a)&&(!gateKey(key)||a.rating===null))||!v.actions||typeof v.actions!=="object"||Array.isArray(v.actions)||!Object.entries(v.actions).every(([key,a])=>validMeasure(key)&&validAction(a)))throw Error("Invalid I.P.O.E. storage");
 return v;
}
function publicAudit(v:StoredAudit):Audit{return {...v,answers:Object.fromEntries(Object.entries(v.answers).map(([k,{photoHash:_,...a}])=>[k,a]))};}
async function read(account:AccountId,id:string){
 const blob=await get(auditPath(account,id),{...access,useCache:false});
 if(!blob)return null;if(blob.statusCode!==200)throw Error("Unable to read audit");
 return readValidated(await new Response(blob.stream).json(),account,id);
}
export async function getAudit(account:AccountId,id:string){const v=await read(account,id);if(!v)throw new RegionalError("Audit not found.",404);return publicAudit(v);}
export async function listAudits(account:AccountId,cursor?:string,query=""){
 const result:AuditSummary[]=[];let next=cursor,hasMore=false,examined=0;const term=query.trim().toLowerCase();
 const start=prefix(account)+"audits/";
 do{
  const page=await list({prefix:start,limit:20,cursor:next});
  const ids=page.blobs.map(b=>b.pathname.slice(start.length,-5)).filter(validVisitId);
  for(let i=0;i<ids.length;i+=5){
   const audits=await Promise.all(ids.slice(i,i+5).map(id=>read(account,id)));
   for(const audit of audits){
    if(!audit)continue;const searchable=[audit.period,audit.reviewer,audit.auditDate,audit.overallNotes,...Object.values(audit.answers).map(a=>a.location+" "+a.notes),...Object.values(audit.actions).map(a=>a.owner+" "+a.action+" "+a.finding)].join(" ").toLowerCase();
    if(!term||searchable.includes(term))result.push(auditSummary(publicAudit(audit),IPOE_TEMPLATE));
   }
  }
  examined+=page.blobs.length;next=page.cursor;hasMore=page.hasMore;
 }while(term&&result.length===0&&hasMore&&next&&examined<100);
 return {audits:result.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),cursor:hasMore?next:null};
}
export async function createAudit(account:AccountId,id:string,period:string,reviewer:string,auditDate:string){
 if(!validDate(auditDate))throw new RegionalError("Choose a valid audit date.");
 const matches=(v:StoredAudit)=>v.period===period&&v.reviewer===reviewer&&v.auditDate===auditDate;
 const prior=await read(account,id);
 if(prior){if(!matches(prior))throw new RegionalError("Audit already exists. Reopen it from history.",409);return publicAudit(prior);}
 const now=new Date().toISOString();
 const v:StoredAudit={account,id,version:IPOE_VERSION,mode:IPOE_MODE,period,reviewer,auditDate,overallNotes:"",createdAt:now,updatedAt:now,submittedAt:null,revision:0,answers:{},actions:{}};
 try{await put(auditPath(account,id),JSON.stringify(v),{...access,contentType:"application/json",allowOverwrite:false,cacheControlMaxAge:60});return publicAudit(v);}
 catch(e){if(e instanceof BlobPreconditionFailedError||e instanceof Error&&/already exists/i.test(e.message)){const existing=await read(account,id);if(existing&&matches(existing))return publicAudit(existing);}throw e;}
}
async function mutate(account:AccountId,id:string,revision:number,work:(v:StoredAudit)=>StoredAudit|null){
 for(let attempt=0;attempt<8;attempt++){
  try{
   const old=await readBackupBlobForWrite(auditPath(account,id));if(!old)throw new RegionalError("Audit not found.",404);
   const v=readValidated(old.data,account,id),next=work(v);if(!next)return publicAudit(v);
   if(v.revision!==revision)throw new RegionalError("This audit was updated elsewhere. Reload it, then retry your changes.",409);
   next.revision=v.revision+1;next.updatedAt=new Date().toISOString();
   await put(auditPath(account,id),JSON.stringify(next),{...access,contentType:"application/json",ifMatch:old.etag,allowOverwrite:true,cacheControlMaxAge:60});
   return publicAudit(next);
  }catch(e){if(e instanceof BlobPreconditionFailedError){await pauseBackupRetry(attempt);continue;}throw e;}
 }
 throw new RegionalError("Audit is busy. Please retry.",409);
}
function requireDraft(v:StoredAudit){if(v.submittedAt)throw new RegionalError("This audit has been submitted. Its scores cannot be changed.",409);}
export function parseAnswer(key:string,input:unknown){
 if(!validMeasure(key)||!input||typeof input!=="object")throw new RegionalError("Invalid measure.");
 const a=input as Record<string,unknown>;
 if(!validCompletion(a.completion)||!validRating(a.rating)||(gateKey(key)&&a.rating!==null))throw new RegionalError("Invalid response.");
 return {completion:a.completion,rating:a.rating,location:cleanText(a.location,160,"location",false),notes:cleanText(a.notes,2000,"evidence / notes",false)};
}
export async function saveAnswer(account:AccountId,id:string,revision:number,key:string,input:ReturnType<typeof parseAnswer>,photo:Uint8Array|null,removePhoto:boolean){
 const prior=await read(account,id);if(!prior)throw new RegionalError("Audit not found.",404);requireDraft(prior);
 if(!gateKey(key)&&((prior.mode==="binary"&&input.rating!==null)||(prior.mode==="rating"&&input.completion!==null)))throw new RegionalError("Response does not match this audit's scoring format.");
 const hash=photo?createHash("sha256").update(photo).digest("hex"):"";
 if(photo){
  try{await put(photoPath(account,id,key,hash),Buffer.from(photo),{...access,contentType:"image/jpeg",allowOverwrite:false,cacheControlMaxAge:3600});}
  catch(e){if(!(e instanceof BlobPreconditionFailedError||e instanceof Error&&/already exists/i.test(e.message)))throw e;}
 }
 return mutate(account,id,revision,v=>{
  requireDraft(v);
  const old=v.answers[key],photoHash=photo?hash:removePhoto?"":old?.photoHash||"";
  if(old&&old.completion===input.completion&&old.rating===input.rating&&old.location===input.location&&old.notes===input.notes&&photoHash===old.photoHash)return null;
  // If a previously failing answer is corrected before submission, archived action
  // data is retained but does not appear in the active queue.
  const a:StoredAnswer={...input,photo:!!photoHash,photoHash,updatedAt:new Date().toISOString()};
  return {...v,answers:{...v.answers,[key]:a}};
 });
}
export async function saveOverall(account:AccountId,id:string,revision:number,overallNotes:string){
 return mutate(account,id,revision,v=>{requireDraft(v);return v.overallNotes===overallNotes?null:{...v,overallNotes};});
}
export async function submitAudit(account:AccountId,id:string,revision:number){
 return mutate(account,id,revision,v=>{
  if(v.submittedAt)return null;
  const s=stats(publicAudit(v),IPOE_TEMPLATE);
  if(!s.complete)throw new RegionalError("Answer every audit measure and all three hard gates before submitting.");
  return {...v,submittedAt:new Date().toISOString()};
 });
}
export function parseAction(input:unknown):Omit<ActionItem,"updatedAt">{
 if(!input||typeof input!=="object")throw new RegionalError("Invalid corrective action.");
 const a=input as Record<string,unknown>;
 if(!validStatus(a.status)||!validDateOrEmpty(a.dueDate)||!validDateOrEmpty(a.validationDate))throw new RegionalError("Invalid action status or date.");
 const out={finding:cleanText(a.finding,2000,"finding / risk",false),action:cleanText(a.action,2000,"corrective action",false),owner:cleanText(a.owner,120,"owner",false),dueDate:a.dueDate as string,evidence:cleanText(a.evidence,1000,"evidence",false),validationDate:a.validationDate as string,verifiedBy:cleanText(a.verifiedBy,120,"verified by",false),status:a.status,notes:cleanText(a.notes,2000,"follow-up notes",false)};
 if(out.status==="Closed"&&(!out.action||!out.owner||!out.validationDate||!out.verifiedBy||!out.evidence))throw new RegionalError("To close a finding, enter corrective action, owner, verification date, verified by, and evidence.");
 return out;
}
export async function saveAction(account:AccountId,id:string,revision:number,key:string,input:ReturnType<typeof parseAction>){
 return mutate(account,id,revision,v=>{
  if(!isFinding(publicAudit(v),key,IPOE_TEMPLATE))throw new RegionalError("This measure is not an active finding.",409);
  const previous=v.actions[key];if(previous&&Object.entries(input).every(([k,val])=>previous[k as keyof ActionItem]===val))return null;
  return {...v,actions:{...v.actions,[key]:{...input,updatedAt:new Date().toISOString()}}};
 });
}
export async function auditPhoto(account:AccountId,id:string,key:string){
 const v=await read(account,id);const a=v?.answers[key];return a?.photo?get(photoPath(account,id,key,a.photoHash),access):null;
}
