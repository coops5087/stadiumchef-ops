import {NextRequest,NextResponse} from "next/server";
import {BACKUP_AUTH_COOKIE,validBackupSession} from "../../../backup-fulfillment-auth";
import {sameOrigin} from "../../../one-sheet-auth";
import {backupEventHistory,openBackupEvent,closeBackupEvent} from "../../../backup-event-store";
import {BackupError} from "../../../backup-product-model";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const fail=(error:string,status=400)=>reply({error},status);
const authorized=(r:NextRequest)=>validBackupSession(r.cookies.get(BACKUP_AUTH_COOKIE)?.value);
export async function GET(request:NextRequest){
  if(!authorized(request))return fail("Unlock Backup Product Tracker first.",401);
  try{return reply({history:await backupEventHistory()});}
  catch{return fail("Unable to load event history. Try again.",503);}
}
export async function POST(request:NextRequest){
  if(!authorized(request))return fail("Unlock Backup Product Tracker first.",401);
  if(!sameOrigin(request))return fail("Open Backup Product Tracker directly in StadiumOps.",403);
  if(!request.headers.get("content-type")?.startsWith("application/json")||Number(request.headers.get("content-length")||0)>4096)return fail("Invalid event request.");
  try{
    const raw=await request.text();if(raw.length>4096)return fail("Request too large.",413);
    let body;try{body=JSON.parse(raw);}catch{return fail("Invalid event request.");}
    if(!body||typeof body!=="object"||Array.isArray(body))return fail("Invalid event request.");
    if(body.action==="open")return reply({ledger:await openBackupEvent(body)});
    if(body.action==="close")return reply(await closeBackupEvent(body.id,body.confirmOutstanding));
    return fail("Choose an event action.");
  }catch(err){if(err instanceof BackupError)return fail(err.message,err.status);return fail("Unable to update the event. Refresh and retry.",503);}
}
