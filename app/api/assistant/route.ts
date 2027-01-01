import {NextRequest,NextResponse} from "next/server";
import {sameOrigin,isOwnerSession,OWNER_COOKIE} from "../../one-sheet-auth";
import {maintenanceAuthConfigured,verifyMaintenancePin,reserveMaintenanceAttempt,releaseMaintenanceAttempt} from "../../maintenance-auth";
import {AI_COOKIE,AI_AGE,createAssistantSession,validAssistantSession} from "../../assistant/auth";
import {readUsage,reserveQuestion,setApproval,providerReady} from "../../assistant/usage";
import {lookup} from "../../assistant/sources";
import {newestStaffingGrids} from "../../assistant/model";
import {calendarRequestAllowed} from "../../calendar-auth";
import {staffingGrids} from "../../staffing-grid-store";
import {validEventDate} from "../../staffing-grid-types";
import {backupDate} from "../../backup-product-types";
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
 if(body.action!=="ask"||typeof body.question!=="string"||body.question.trim().length<3||Buffer.byteLength(body.question,"utf8")>1000||typeof body.date!=="string"||!validEventDate(body.date)||(body.staffingDateMode!==undefined&&body.staffingDateMode!=="latest"&&body.staffingDateMode!=="selected"))return reply({error:"Enter a short question and a valid event date."},400);
 try{
  if(!await reserveQuestion())return reply({error:"The pilot's lookup limit has been reached. Try tomorrow or contact the owner."},429);
  return reply({answer:await lookup(body.question,body.date,calendarRequestAllowed(r),body.staffingDateMode??"selected")});
 }catch{return reply({error:"Assistant temporarily unavailable. No paid request will be started if usage tracking cannot be verified."},503);}
}
