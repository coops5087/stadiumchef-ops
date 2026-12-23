import { NextRequest } from "next/server";
import { calendarRequestAllowed } from "../../../../calendar-auth";
import { calendarCurrent,calendarFile } from "../../../../calendar-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest,{params}:{params:Promise<{page:string}>}){
  if(!calendarRequestAllowed(request))return new Response("Calendar access required.",{status:401,headers:{"Cache-Control":"no-store"}});
  try{
    const {page}=await params;const m=await calendarCurrent(),index=Number(page)-1;
    if(!m||!Number.isInteger(index)||index<0||index>=m.images.length)return new Response("Not found.",{status:404});
    const r=await calendarFile(m.images[index]);
    if(!r||r.statusCode!==200)return new Response("Not found.",{status:404});
    return new Response(r.stream,{headers:{"Content-Type":"image/png","Content-Length":String(r.blob.size),"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"}});
  }catch{return new Response("Calendar unavailable.",{status:503})}
}
