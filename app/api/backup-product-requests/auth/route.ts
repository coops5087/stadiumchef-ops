import {NextRequest,NextResponse} from "next/server";
import {sameOrigin} from "../../../one-sheet-auth";
import {BACKUP_AUTH_COOKIE,BACKUP_AUTH_AGE,backupAuthConfigured,verifyBackupPin,newBackupSession,reserveBackupAttempt,releaseBackupAttempt} from "../../../backup-fulfillment-auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=20;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function POST(request:NextRequest){
  if(!sameOrigin(request)||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Open Fulfillment directly in StadiumOps."},403);
  if(Number(request.headers.get("content-length")||0)>1024)return reply({error:"Invalid request."},413);
  let body;
  try{const raw=await request.text();if(raw.length>1024)return reply({error:"Invalid request."},413);body=JSON.parse(raw);}catch{return reply({error:"Invalid request."},400);}
  const options={httpOnly:true,sameSite:"lax" as const,secure:request.nextUrl.protocol==="https:"||process.env.VERCEL==="1",path:"/"};
  if(body?.action==="logout"){
    const response=reply({ok:true});
    response.cookies.set(BACKUP_AUTH_COOKIE,"",{...options,maxAge:0});
    return response;
  }
  if(body?.action!=="login"||typeof body.pin!=="string"||!/^\d{4}$/.test(body.pin))return reply({error:"Enter the four-digit PIN."},400);
  if(!backupAuthConfigured())return reply({error:"Fulfillment access is temporarily unavailable."},503);
  try{
    // Vercel supplies the trusted forwarding header; do not trust arbitrary client IP fields.
    const ip=(request.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();
    const reservation=await reserveBackupAttempt(ip);
    if(!reservation)return reply({error:"Too many PIN attempts. Please try again in 15 minutes."},429);
    if(!await verifyBackupPin(body.pin))return reply({error:"Incorrect PIN. Please try again."},401);
    // If releasing the reservation fails, the valid PIN still succeeds; the slot expires.
    await releaseBackupAttempt(reservation).catch(()=>{});
    const response=reply({ok:true});
    response.cookies.set(BACKUP_AUTH_COOKIE,newBackupSession(),{...options,maxAge:BACKUP_AUTH_AGE});
    return response;
  }catch{return reply({error:"Unable to unlock Fulfillment right now. Try again."},503);}
}
