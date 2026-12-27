import {NextRequest,NextResponse} from "next/server";
import {sameOrigin} from "../../../../one-sheet-auth";
import {BackupError} from "../../../../backup-product-model";
import {cleanSubscription,disableBackupPush,enableBackupPush,pushKeys,validPushEndpoint} from "../../../../backup-product-push";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=20;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(value:unknown,status=200)=>NextResponse.json(value,{status,headers});
export async function GET(_request:NextRequest,{params}:{params:Promise<{action:string}>}){
  if((await params).action!=="config")return reply({error:"Not found."},404);
  const keys=pushKeys();
  return keys?reply({publicKey:keys.publicKey}):reply({error:"Notification setup is temporarily unavailable."},503);
}
export async function POST(request:NextRequest,{params}:{params:Promise<{action:string}>}){
  const {action}=await params;
  if(action!=="subscribe"&&action!=="unsubscribe")return reply({error:"Not found."},404);
  if(!sameOrigin(request)||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Open the tracker directly in StadiumOps."},403);
  if(Number(request.headers.get("content-length")||0)>4000)return reply({error:"Request too large."},413);
  try {
    const raw=await request.text();
    if(raw.length>4000)return reply({error:"Request too large."},413);
    let body;
    try {body=JSON.parse(raw);}catch{return reply({error:"Invalid notification subscription."},400);}
    if(action==="subscribe")await enableBackupPush(cleanSubscription(body));
    else {
      if(!validPushEndpoint(body?.endpoint))return reply({error:"Invalid notification subscription."},400);
      await disableBackupPush(body.endpoint);
    }
    return reply({ok:true});
  }catch(error){
    if(error instanceof BackupError)return reply({error:error.message},error.status);
    return reply({error:"Unable to update notifications. Try again."},503);
  }
}
