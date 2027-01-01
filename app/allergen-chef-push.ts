import "server-only";
import {createHash} from "node:crypto";
import {put,BlobPreconditionFailedError} from "@vercel/blob";
import webpush from "web-push";
import {cleanSubscription,pushKeys} from "./backup-product-push";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {ChefPageError,chefPageNotification,reserveChefPage,chefPageHistory,completeChefPageRecord,parseChefCompletion,type ChefPage} from "./allergen-chef-model";

type Subscription=ReturnType<typeof cleanSubscription>;
type State={recipient:Subscription|null;pages:ChefPage[]};
const path="suites-allergen-chef-demo/state.json";
const empty=():State=>({recipient:null,pages:[]});
export const chefRecipientHash=(endpoint:string)=>createHash("sha256").update(endpoint).digest("hex");
async function read(){
 const old=await readBackupBlobForWrite(path);
 if(!old)return {data:empty(),etag:""};
 const data=old.data as State;
 if(!data||!Array.isArray(data.pages))throw Error("Invalid demo state");
 if(data.recipient)cleanSubscription(data.recipient);
 return {data,etag:old.etag};
}
async function mutate<T>(transform:(s:State)=>{next:State;value:T;write?:boolean}):Promise<T>{
 for(let i=0;i<8;i++){
  let creating=false;
  try{
   const old=await read(),{next,value,write}=transform(old.data);
   if(write===false)return value;
   creating=!old.etag;
   await put(path,JSON.stringify({...next,pages:chefPageHistory(next.pages)}),{access:"private",contentType:"application/json",cacheControlMaxAge:60,
    ...(old.etag?{ifMatch:old.etag,allowOverwrite:true}:{allowOverwrite:false})});
   return value;
  }catch(e){if(e instanceof BlobPreconditionFailedError||(creating&&e instanceof Error&&/already exists/i.test(e.message))){await pauseBackupRetry(i);continue;}throw e;}
 }
 throw new ChefPageError("Demo paging is busy. Try again.",409);
}
export async function chefDemoStatus(){
 const {data}=await read();
 return {recipientHash:data.recipient?chefRecipientHash(data.recipient.endpoint):null,pages:chefPageHistory(data.pages),publicKey:pushKeys()?.publicKey||null};
}
export async function enableChefDemo(subscription:Subscription,replace:boolean){
 if(!pushKeys())throw new ChefPageError("Notification setup is unavailable.",503);
 return mutate(s=>{
  if(s.recipient&&s.recipient.endpoint!==subscription.endpoint&&!replace)throw new ChefPageError("Another demo phone is enrolled. Confirm replacement first.",409);
  return {next:{...s,recipient:subscription},value:{recipientHash:chefRecipientHash(subscription.endpoint)}};
 });
}
export async function disableChefDemo(){
 return mutate(s=>({next:{...s,recipient:null},value:undefined,write:!!s.recipient}));
}
export async function completeChefPage(input:ReturnType<typeof parseChefCompletion>){
 return mutate(s=>{
  const result=completeChefPageRecord(s.pages,input);
  return {next:{...s,pages:result.pages},value:result.record,write:result.changed};
 });
}
export async function sendChefPage(page:ChefPage){
 const vapidDetails=pushKeys();
 if(!vapidDetails)throw new ChefPageError("Chef paging is temporarily unavailable. Contact Culinary directly.",503);
 const reserved=await mutate(s=>{
  if(!s.recipient)throw new ChefPageError("Demo chef alerts are not enabled. Contact Culinary directly.",503);
  const r=reserveChefPage(s.pages,page);return {next:{...s,pages:r.pages},value:{recipient:s.recipient,...r},write:r.newPage};
 });
 if(!reserved.newPage){
  if(reserved.record.status==="sent")return {ok:true};
  throw new ChefPageError(reserved.record.status==="pending"?"Page delivery has not been confirmed. Contact the chef directly.":"The page was not sent. Start a new page or contact the chef directly.",409);
 }
 let status:"sent"|"failed"="failed",gone=false;
 try{
  await webpush.sendNotification(reserved.recipient,JSON.stringify(chefPageNotification(page)),{vapidDetails,TTL:120,urgency:"high",timeout:5000});
  status="sent";
 }catch(error){
  const code=(error as {statusCode?:number})?.statusCode;
  gone=code===404||code===410;
  console.warn("Demo chef push failed",code||"network");
 }
 try{
  await mutate(s=>({next:{...s,recipient:gone&&s.recipient?.endpoint===reserved.recipient.endpoint?null:s.recipient,pages:s.pages.map(p=>p.id===page.id?{...p,status}:p)},value:undefined}));
 }catch{console.warn("Demo chef page result could not be recorded");}
 if(status!=="sent")throw new ChefPageError("The chef page could not be sent. Contact Culinary directly.",503);
 return {ok:true};
}
