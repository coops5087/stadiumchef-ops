import { NextRequest } from "next/server";
import { calendarRequestAllowed } from "../../../calendar-auth";
import { calendarCurrent,calendarFile } from "../../../calendar-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
  if(!calendarRequestAllowed(request))return new Response("Calendar access required.",{status:401,headers:{"Cache-Control":"no-store"}});
  try{
    const m=await calendarCurrent();if(!m)return new Response("No calendar published.",{status:404});
    const r=await calendarFile(m.pdf);if(!r||r.statusCode!==200)return new Response("Not found.",{status:404});
    return new Response(r.stream,{headers:{"Content-Type":"application/pdf","Content-Disposition":'inline; filename="MBS-Event-Calendar.pdf"',"Content-Length":String(r.blob.size),"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"}});
  }catch{return new Response("Calendar unavailable.",{status:503})}
}
