import {NextRequest,NextResponse} from "next/server";
import {sameOrigin} from "../../../../one-sheet-auth";
import {maintenanceAuthConfigured,verifyMaintenancePin,reserveMaintenanceAttempt,releaseMaintenanceAttempt} from "../../../../maintenance-auth";
import {PLANNER_AUTH_COOKIE,PLANNER_AUTH_AGE,createPlannerSession} from "../../../../suites-event-planner-auth";
import {PREP_AUTH_COOKIE,PREP_AUTH_AGE,createPrepSession} from "../../../../prep-calculator-auth";
import {ORDER_AUTH_COOKIE,ORDER_AUTH_AGE,createOrderSession} from "../../../../order-guide-auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function POST(request:NextRequest){
 if(!sameOrigin(request)||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Open Suites Event Planner directly in StadiumOps."},403);
 if(Number(request.headers.get("content-length")||0)>1024)return reply({error:"Invalid request."},413);
 let body;
 try{const raw=await request.text();if(raw.length>1024)return reply({error:"Invalid request."},413);body=JSON.parse(raw);}catch{return reply({error:"Invalid request."},400);}
 const options={httpOnly:true,sameSite:"lax" as const,secure:request.nextUrl.protocol==="https:"||process.env.VERCEL==="1",path:"/"};
 if(body?.action==="logout"){const res=reply({ok:true});for(const cookie of [PLANNER_AUTH_COOKIE,PREP_AUTH_COOKIE,ORDER_AUTH_COOKIE])res.cookies.set(cookie,"",{...options,maxAge:0});return res;}
 if(body?.action!=="login"||typeof body.pin!=="string"||!/^\d{4}$/.test(body.pin))return reply({error:"Enter the four-digit PIN."},400);
 if(!maintenanceAuthConfigured())return reply({error:"Suites Event Planner access is temporarily unavailable."},503);
 try{
  // Reuse the shared management PIN's durable throttle; a second entry point
  // must not multiply the number of guesses allowed.
  const ip=(request.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();
  const reservation=await reserveMaintenanceAttempt(ip);
  if(!reservation)return reply({error:"Too many PIN attempts. Please try again in 15 minutes."},429);
  if(!await verifyMaintenancePin(body.pin))return reply({error:"Incorrect PIN. Please try again."},401);
  await releaseMaintenanceAttempt(reservation).catch(()=>{});
  const response=reply({ok:true});
  response.cookies.set(PLANNER_AUTH_COOKIE,createPlannerSession(),{...options,maxAge:PLANNER_AUTH_AGE});
  response.cookies.set(PREP_AUTH_COOKIE,createPrepSession(),{...options,maxAge:PREP_AUTH_AGE});
  response.cookies.set(ORDER_AUTH_COOKIE,createOrderSession(),{...options,maxAge:ORDER_AUTH_AGE});
  return response;
 }catch{return reply({error:"Unable to unlock Suites Event Planner right now. Try again."},503);}
}
