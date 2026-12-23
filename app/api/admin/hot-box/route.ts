import { NextRequest, NextResponse } from "next/server";
import { isOwnerSession, OWNER_COOKIE, sameOrigin } from "../../../one-sheet-auth";
import { noCache } from "../../../hub-auth";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=20;
const origin="https://suites-push-tracker.coops5087.chatgpt.site";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:noCache});
const authorized=(req:NextRequest)=>isOwnerSession(req.cookies.get(OWNER_COOKIE)?.value);

async function tracker(path:"/api/events"|"/api/events/start",data?:{name:string;eventId:number;confirm:true}){
  const key=process.env.HOT_BOX_ADMIN_SERVICE_KEY;
  if(!key)return reply({error:"Tracker connection is not configured."},503);
  try{
    const r=await fetch(origin+path,{
      method:data?"POST":"GET",headers:{"X-Suites-Key":key,...(data?{"Content-Type":"application/json",Origin:origin}:{})},
      body:data?JSON.stringify(data):undefined,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)
    });
    const j=await r.json();
    if(r.status===409)return reply({error:"An event has already been started. Refresh the current event before resetting."},409);
    if(!r.ok)return reply({error:"Unable to connect to the hot box tracker. Try again."},502);
    if(data)return reply({ok:true,event:j.event});
    if(!j.current||!Number.isSafeInteger(j.current.id))return reply({error:"Invalid tracker response."},502);
    return reply({current:j.current});
  }catch{return reply({error:"Unable to connect to the hot box tracker. Try again."},502)}
}
export async function GET(req:NextRequest){
  if(!authorized(req))return reply({error:"Sign in to StadiumChef Admin first."},401);
  return tracker("/api/events");
}
export async function POST(req:NextRequest){
  if(!authorized(req))return reply({error:"Sign in to StadiumChef Admin first."},401);
  if(!sameOrigin(req)||!req.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Request not allowed."},403);
  if(Number(req.headers.get("content-length")||0)>2048)return reply({error:"Invalid request."},400);
  const v=await req.json().catch(()=>null);
  const name=typeof v?.name==="string"?v.name.trim():"";
  if(name.length<2||name.length>40||/[\x00-\x1f\x7f]/.test(name)||!Number.isSafeInteger(v?.eventId)||v.eventId<0||v.confirm!==true)
    return reply({error:"Enter an event name (2–40 characters) and confirm the reset."},400);
  return tracker("/api/events/start",{name,eventId:v.eventId,confirm:true});
}
