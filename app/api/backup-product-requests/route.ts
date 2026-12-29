import {NextRequest,NextResponse,after} from "next/server";
import {backupDate,validBackupDate,validBackupId} from "../../backup-product-types";
import {BackupError,parseBackupCreate,parseBackupTransition} from "../../backup-product-model";
import {backupRequests,transitionBackup} from "../../backup-product-store";
import {activeBackupEvent,readBackupEvent,requestForEvent,transitionForEvent} from "../../backup-event-store";
import {notifyBackupRequest} from "../../backup-product-push";
import {BACKUP_AUTH_COOKIE,validBackupSession} from "../../backup-fulfillment-auth";
import {sameOrigin} from "../../one-sheet-auth";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(value:unknown,status=200)=>NextResponse.json(value,{status,headers});
const error=(message:string,status=400)=>reply({error:message},status);
const attempts=new Map<string,{count:number;until:number}>();
function allowWrite(request:NextRequest) {
  const now=Date.now(),ip=(request.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();
  for(const [key,value] of attempts) if(value.until<=now) attempts.delete(key);
  const prior=attempts.get(ip);
  // Shared stadium Wi-Fi can serve many employees, so permit legitimate bursts.
  if((prior&&prior.count>=180)||(!prior&&attempts.size>=5000)) return false;
  attempts.set(ip,{count:(prior?.count||0)+1,until:prior?.until||now+60_000});
  return true;
}
export async function GET(request:NextRequest) {
  if(!validBackupSession(request.cookies.get(BACKUP_AUTH_COOKIE)?.value))return error("Unlock Backup Product Tracker first.",401);
  const today=backupDate(),date=request.nextUrl.searchParams.get("date"),eventId=request.nextUrl.searchParams.get("event");
  if(date!==null&&(!validBackupDate(date)||date>today))return error("Choose today's date or an earlier date.");
  if(eventId!==null&&!validBackupId(eventId))return error("Choose a valid event.");
  if(date&&eventId)return error("Choose one event or date.");
  try {
    const active=await activeBackupEvent();
    if(eventId){const row=await readBackupEvent(eventId);return reply({date:row.event.date,today,records:row.records,event:row.event,activeEvent:active?.event??null,activeOutstanding:active?.records.filter(r=>r.status!=="delivered").length??0,legacy:false});}
    if(date)return reply({date,today,records:await backupRequests(date),event:null,activeEvent:active?.event??null,activeOutstanding:active?.records.filter(r=>r.status!=="delivered").length??0,legacy:true});
    return reply({date:active?.event.date??today,today,records:active?.records??[],event:active?.event??null,activeEvent:active?.event??null,activeOutstanding:active?.records.filter(r=>r.status!=="delivered").length??0,legacy:false});
  }catch(err){if(err instanceof BackupError)return error(err.message,err.status);return error("Unable to sync the tracker. Try refreshing.",503);}
}
export async function POST(request:NextRequest) {
  if(!sameOrigin(request)) return error("Open Backup Product Request directly in StadiumOps.",403);
  if(!request.headers.get("content-type")?.startsWith("application/json")) return error("Invalid request format.");
  if(Number(request.headers.get("content-length")||0)>4096) return error("Request too large.",413);
  if(!allowWrite(request)) return error("Too many updates. Wait a moment and try again.",429);
  let body:Record<string,unknown>;
  try {
    const raw=await request.text();
    if(raw.length>4096) return error("Request too large.",413);
    const parsed=JSON.parse(raw);
    if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)) return error("Invalid request.");
    body=parsed;
  } catch {return error("Invalid request.");}
  if((body.action==="push"||body.action==="deliver")&&!validBackupSession(request.cookies.get(BACKUP_AUTH_COOKIE)?.value))return error("Unlock Backup Product Tracker first.",401);
  try {
    const result=body.action==="request"?await requestForEvent(parseBackupCreate(body)):
      body.action==="push"||body.action==="deliver"?await (body.eventId?transitionForEvent(parseBackupTransition(body)):transitionBackup(parseBackupTransition(body))):null;
    if(!result)return error("Choose a valid action.");
    if(result.changed)after(()=>notifyBackupRequest(result.record));
    if(body.action==="request"){
      // Public ordering never returns the queue, audit history, or fulfillment status.
      const {id,date,eventId,product,location,quantity,unit,requestedAt}=result.record;
      return reply({receipt:{id,date,eventId,product,location,quantity,unit,requestedAt}},201);
    }
    return reply({record:result.record,records:result.records});
  } catch(err) {
    if(err instanceof BackupError) return error(err.message,err.status);
    console.error("Backup product update failed",err instanceof Error?err.name:"Unknown error");
    return error("Unable to save. Retry to confirm your update.",503);
  }
}

