import "server-only";
import {get,put,BlobPreconditionFailedError} from "@vercel/blob";
import {readBackupBlobForWrite,pauseBackupRetry} from "../backup-blob-version";
import {PILOT_CENTS,type Usage} from "./model";
import {backupDate} from "../backup-product-types";
const path=(month:string)=>"stadiumops-assistant/usage/"+month+".json";
type Ledger={month:string;questions:number;aiCalls:number;reservedCents:number;approved:boolean;day:string;dailyQuestions:number};
const blank=(month:string):Ledger=>({month,questions:0,aiCalls:0,reservedCents:0,approved:false,day:backupDate(),dailyQuestions:0});
const valid=(v:unknown,month:string):Ledger=>{
 const x=v as Ledger;if(!x||x.month!==month||![x.questions,x.aiCalls,x.reservedCents,x.dailyQuestions].every(n=>Number.isSafeInteger(n)&&n>=0)||typeof x.approved!=="boolean"||typeof x.day!=="string"||x.reservedCents>PILOT_CENTS)throw Error("Invalid assistant usage ledger.");return x;
};
const monthNow=()=>backupDate().slice(0,7);
export function providerReady(){return process.env.STADIUM_AI_PROVIDER==="gateway"&&!!process.env.VERCEL_OIDC_TOKEN||process.env.STADIUM_AI_PROVIDER==="openai"&&!!process.env.OPENAI_API_KEY;}
function publicUsage(x:Ledger):Usage{return {month:x.month,questions:x.questions,aiCalls:x.aiCalls,reservedCents:x.reservedCents,approved:x.approved,maxCents:PILOT_CENTS,providerReady:providerReady()};}
export async function readUsage(){
 const month=monthNow(),r=await get(path(month),{access:"private",useCache:false});if(!r)return publicUsage(blank(month));
 if(r.statusCode!==200)throw Error("Usage tracking unavailable.");return publicUsage(valid(await new Response(r.stream).json(),month));
}
async function mutate<T>(work:(ledger:Ledger)=>{result:T;write:boolean}):Promise<T>{
 const month=monthNow();
 for(let i=0;i<8;i++){
  let creating=false;
  try{
   const old=await readBackupBlobForWrite(path(month)),ledger=old?valid(old.data,month):blank(month);
   const {result,write}=work(ledger);if(!write)return result;creating=!old;
   await put(path(month),JSON.stringify(ledger),{access:"private",contentType:"application/json",cacheControlMaxAge:60,...(old?{ifMatch:old.etag,allowOverwrite:true}:{allowOverwrite:false})});return result;
  }catch(e){if(e instanceof BlobPreconditionFailedError||(creating&&e instanceof Error&&/already exists/i.test(e.message))){await pauseBackupRetry(i);continue;}throw e;}
 }
 throw Error("Assistant usage tracking is busy.");
}
export function reserveQuestion(){return mutate(ledger=>{
 const today=backupDate();if(ledger.day!==today){ledger.day=today;ledger.dailyQuestions=0;}
 if(ledger.dailyQuestions>=200||ledger.questions>=4000)return {result:false,write:false};
 ledger.questions++;ledger.dailyQuestions++;return {result:true,write:true};
});}
// Each model call reserves two cents conservatively before it starts. No refunds,
// retries, automatic renewal, or automatic refill. A new month starts unapproved.
export function reserveAI(){return mutate(ledger=>{
 if(!providerReady()||!ledger.approved||ledger.reservedCents+2>PILOT_CENTS)return {result:false,write:false};
 ledger.aiCalls++;ledger.reservedCents+=2;return {result:true,write:true};
});}
export function setApproval(approved:boolean){return mutate(ledger=>{ledger.approved=approved&&providerReady();return {result:publicUsage(ledger),write:true};});}
