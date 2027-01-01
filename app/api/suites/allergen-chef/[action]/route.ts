import {NextRequest,NextResponse} from "next/server";
import {sameOrigin} from "../../../../one-sheet-auth";
import {maintenanceAuthConfigured,verifyMaintenancePin,reserveMaintenanceAttempt,releaseMaintenanceAttempt} from "../../../../maintenance-auth";
import {CHEF_DEMO_COOKIE,CHEF_DEMO_AGE,newChefDemoSession,validChefDemoSession} from "../../../../allergen-chef-auth";
import {ChefPageError,parseChefPage,parseChefCompletion} from "../../../../allergen-chef-model";
import {chefDemoStatus,disableChefDemo,enableChefDemo,sendChefPage,completeChefPage} from "../../../../allergen-chef-push";
import {cleanSubscription} from "../../../../backup-product-push";
import {BackupError} from "../../../../backup-product-model";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const authorized=(req:NextRequest)=>validChefDemoSession(req.cookies.get(CHEF_DEMO_COOKIE)?.value);
function failure(error:unknown){if(error instanceof ChefPageError||error instanceof BackupError)return reply({error:error.message},error.status);return reply({error:"Chef demo is temporarily unavailable. Contact Culinary directly if needed."},503);}
export async function GET(req:NextRequest,{params}:{params:Promise<{action:string}>}){
 if((await params).action!=="status")return reply({error:"Not found."},404);
 if(!authorized(req))return reply({unlocked:false});
 try{return reply({unlocked:true,...await chefDemoStatus()});}catch(error){return failure(error);}
}
export async function POST(req:NextRequest,{params}:{params:Promise<{action:string}>}){
 const {action}=await params;
 if(!sameOrigin(req)||!req.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Open Suite Menu Allergens directly in StadiumOps."},403);
 if(Number(req.headers.get("content-length")||0)>5000)return reply({error:"Request too large."},413);
 let body;try{const raw=await req.text();if(raw.length>5000)return reply({error:"Request too large."},413);body=JSON.parse(raw);}catch{return reply({error:"Invalid request."},400);}
 const options={httpOnly:true,sameSite:"strict" as const,secure:req.nextUrl.protocol==="https:"||process.env.VERCEL==="1",path:"/api/suites/allergen-chef"};
 try{
  if(action==="page")return reply(await sendChefPage(parseChefPage(body)));
  if(action==="logout"){const r=reply({ok:true});r.cookies.set(CHEF_DEMO_COOKIE,"",{...options,maxAge:0});return r;}
  if(action==="login"){
   if(!maintenanceAuthConfigured())return reply({error:"Management access is unavailable."},503);
   if(typeof body?.pin!=="string"||!/^\d{4}$/.test(body.pin))return reply({error:"Enter your four-digit Management PIN."},400);
   const ip=(req.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();
   const reservation=await reserveMaintenanceAttempt(ip);
   if(!reservation)return reply({error:"Too many PIN attempts. Try again in 15 minutes."},429);
   if(!await verifyMaintenancePin(body.pin))return reply({error:"Incorrect PIN. Please try again."},401);
   await releaseMaintenanceAttempt(reservation).catch(()=>{});
   const r=reply({ok:true});r.cookies.set(CHEF_DEMO_COOKIE,newChefDemoSession(),{...options,maxAge:CHEF_DEMO_AGE});return r;
  }
  if(!authorized(req))return reply({error:"Unlock Management PIN first."},401);
  if(action==="complete")return reply({ok:true,page:await completeChefPage(parseChefCompletion(body))});
  if(action==="subscribe")return reply({ok:true,...await enableChefDemo(cleanSubscription(body?.subscription),body?.replace===true)});
  if(action==="unsubscribe"){await disableChefDemo();return reply({ok:true});}
  return reply({error:"Not found."},404);
 }catch(error){return failure(error);}
}
