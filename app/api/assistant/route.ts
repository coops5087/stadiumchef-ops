import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {sameOrigin,isOwnerSession,OWNER_COOKIE} from "../../one-sheet-auth";
import {maintenanceAuthConfigured,verifyMaintenancePin,reserveMaintenanceAttempt,releaseMaintenanceAttempt} from "../../maintenance-auth";
import {AI_COOKIE,AI_AGE,createAssistantSession,validAssistantSession} from "../../assistant/auth";
import {readUsage,reserveQuestion,setApproval,providerReady} from "../../assistant/usage";
import {lookup,lookupRecipe} from "../../assistant/sources";
import {readOrderGuide} from "../../order-guide-store";
import {buildRecipeOrderGuide} from "../../assistant/recipe-order-guide";
import {newestStaffingGrids,questionEventDate} from "../../assistant/model";
import {normalizeStadiumSpeech} from "../../assistant/speech-normalization";
import {parseBuildCommand} from "../../assistant/build-command";
import {prepareBuildAlert,BuildActionError} from "../../assistant/build-actions";
import {parseWarehouseCommand} from "../../assistant/warehouse-command";
import {publicBackupEvent} from "../../backup-event-store";
import {calendarRequestAllowed} from "../../calendar-auth";
import {staffingGrids} from "../../staffing-grid-store";
import {validEventDate} from "../../staffing-grid-types";
import {backupDate,BACKUP_PATH,BACKUP_FULFILLMENT_PATH} from "../../backup-product-types";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const manager=(r:NextRequest)=>validAssistantSession(r.cookies.get(AI_COOKIE)?.value);
const owner=(r:NextRequest)=>isOwnerSession(r.cookies.get(OWNER_COOKIE)?.value);
export async function GET(r:NextRequest){
 if(r.nextUrl.searchParams.get("usage")==="1"){
  if(!owner(r))return reply({error:"Owner access required."},401);
  try{return reply({usage:await readUsage()});}catch{return reply({error:"Unable to load pilot usage."},503);}
 }
 if(!manager(r))return reply({error:"Enter your Management PIN."},401);
 try{
  const grids=newestStaffingGrids(await staffingGrids());
  const byDate=new Map<string,{date:string;name:string}>();for(const g of grids)if(!byDate.has(g.eventDate))byDate.set(g.eventDate,{date:g.eventDate,name:g.eventName});
  const dates=[...byDate.values()].slice(0,30);
  return reply({today:backupDate(),dates});
 }catch{return reply({today:backupDate(),dates:[],notice:"Staffing grid dates temporarily unavailable."});}
}
export async function POST(r:NextRequest){
 if(!sameOrigin(r)||!r.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Open StadiumOps AI directly."},403);
 if(Number(r.headers.get("content-length")||0)>4096)return reply({error:"Request too large."},413);
 let body;try{const raw=await r.text();if(raw.length>4096)return reply({error:"Request too large."},413);body=JSON.parse(raw);}catch{return reply({error:"Invalid request."},400);}
 if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"Invalid request."},400);
 const opt={httpOnly:true,sameSite:"strict" as const,secure:process.env.VERCEL==="1"||r.nextUrl.protocol==="https:",path:"/"};
 if(body.action==="logout"){const out=reply({ok:true});out.cookies.set(AI_COOKIE,"",{...opt,maxAge:0});return out;}
 if(body.action==="login"){
  if(typeof body.pin!=="string"||!/^\d{4}$/.test(body.pin))return reply({error:"Enter the four-digit Management PIN."},400);
  if(!maintenanceAuthConfigured())return reply({error:"Management access temporarily unavailable."},503);
  try{
   const ip=(r.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim(),reservation=await reserveMaintenanceAttempt(ip);
   if(!reservation)return reply({error:"Too many PIN attempts. Try again in 15 minutes."},429);
   if(!await verifyMaintenancePin(body.pin))return reply({error:"Incorrect Management PIN."},401);
   await releaseMaintenanceAttempt(reservation).catch(()=>{});
   const out=reply({ok:true});out.cookies.set(AI_COOKIE,createAssistantSession(),{...opt,maxAge:AI_AGE});return out;
  }catch{return reply({error:"Unable to unlock right now."},503);}
 }
 if(body.action==="approval"){
  if(!owner(r))return reply({error:"Owner access required."},401);
  if(typeof body.approved!=="boolean"||(body.approved&&body.confirm!=="APPROVE $10 PILOT"))return reply({error:"Explicit approval required."},400);
  if(body.approved&&!providerReady())return reply({error:"No AI provider has been connected. Free source lookup remains available."},409);
  try{return reply({usage:await setApproval(body.approved)});}catch{return reply({error:"Unable to save approval."},503);}
 }
 if(!manager(r))return reply({error:"Enter your Management PIN."},401);
 if(body.action==="recipe-order-guide"){
  if(typeof body.question!=="string"||body.question.trim().length<3||Buffer.byteLength(body.question,"utf8")>1000||typeof body.key!=="string"||!/^[a-f0-9]{64}$/.test(body.key))return reply({error:"Scale a recipe before creating an order guide."},400);
  try{
   if(!await reserveQuestion())return reply({error:"The pilot's lookup limit has been reached. Try tomorrow or contact the owner."},429);
   // Recalculate from the private library instead of accepting modified
   // ingredient quantities or a purchasing catalog from the browser.
   const result=await lookupRecipe(normalizeStadiumSpeech(body.question));
   if(result.status!=="found"||!result.scaledRecipe||result.orderGuideKey!==body.key)return reply({error:"The recipe result has changed. Scale it again before creating an order guide."},409);
   const guide=await readOrderGuide();
   return reply({orderGuide:buildRecipeOrderGuide(result.scaledRecipe,guide)});
  }catch{return reply({error:"Unable to read the recipe or purchasing reference right now. Try again."},503);}
 }
 if(body.action!=="ask"||typeof body.question!=="string"||body.question.trim().length<3||Buffer.byteLength(body.question,"utf8")>1000||(body.date!==undefined&&(typeof body.date!=="string"||!validEventDate(body.date)))||(body.staffingDateMode!==undefined&&body.staffingDateMode!=="latest"&&body.staffingDateMode!=="selected"))return reply({error:"Enter a short question and a valid event date."},400);
 try{
  if(!await reserveQuestion())return reply({error:"The pilot's lookup limit has been reached. Try tomorrow or contact the owner."},429);
  const question=normalizeStadiumSpeech(body.question);
  const build=parseBuildCommand(question);
  if(build){
   const draft=await prepareBuildAlert(build,r.cookies.get(AI_COOKIE)!.value);
   if(!draft)return reply({answer:{title:"No Game Day Builds Event Open",message:"Open an event in Suites Chef Controls before sending a food-ready alert. Nothing has been sent.",status:"missing",sources:[{title:"Chef Controls",href:"/unlock/food-chef"}]}});
   const askedDate=questionEventDate(question,backupDate());
   if(askedDate&&askedDate!==draft.event.date)return reply({answer:{title:"Game Day Builds Event Date",message:"Food-ready alerts can only be sent for the open event: "+draft.event.name+" ("+draft.event.date+"). Nothing has been sent.",status:"limited",sources:[{title:"Game Day Builds",href:"/game-day-builds"}]}});
   return reply({buildDraft:draft});
  }
  const order=parseWarehouseCommand(question);
  if(order){
   const event=await publicBackupEvent();
   if(!event)return reply({answer:{title:"No Warehouse Event Open",message:"Management needs to open an event in Backup Product Tracker before a request can be sent. Nothing has been submitted.",status:"missing",sources:[{title:"Backup Product Tracker",href:BACKUP_FULFILLMENT_PATH}]}});
   const askedDate=questionEventDate(question,backupDate());
   if(askedDate&&askedDate!==event.date)return reply({answer:{title:"Warehouse Request Date",message:"Requests can only be sent to the open event: "+event.name+" ("+event.date+"). No request was sent. Ask again without a different date if that is the intended event.",status:"limited",sources:[{title:"Backup Product Request",href:BACKUP_PATH}]}});
   return reply({warehouseDraft:{id:randomUUID(),event,fields:order.fields,ambiguous:order.ambiguous}});
  }
  return reply({answer:await lookup(question,body.date??backupDate(),calendarRequestAllowed(r),body.staffingDateMode??"latest")});
 }catch(e){if(e instanceof BuildActionError)return reply({error:e.message},e.status);return reply({error:"Assistant temporarily unavailable. No paid request will be started if usage tracking cannot be verified."},503);}
}
