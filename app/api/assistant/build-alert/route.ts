import {NextRequest,NextResponse} from "next/server";
import {AI_COOKIE,validAssistantSession} from "../../../assistant/auth";
import {sameOrigin} from "../../../one-sheet-auth";
import {BuildActionError,sendBuildAlert} from "../../../assistant/build-actions";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=120;
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
export async function POST(r:NextRequest){
 if(!sameOrigin(r)||!r.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Open StadiumOps AI directly."},403);
 const session=r.cookies.get(AI_COOKIE)?.value;
 if(!session||!validAssistantSession(session))return reply({error:"Your Management PIN session expired. Reopen the assistant."},401);
 if(Number(r.headers.get("content-length")||0)>4096)return reply({error:"Request too large."},413);
 let body;try{const raw=await r.text();if(raw.length>4096)return reply({error:"Request too large."},413);body=JSON.parse(raw);}catch{return reply({error:"Invalid alert confirmation."},400);}
 try{return reply(await sendBuildAlert(body,session));}catch(e){
  if(e instanceof BuildActionError)return reply({error:e.message,uncertain:e.uncertain},e.status);
  return reply({error:"Unable to verify the alert. Check Game Day Builds before sending again.",uncertain:true},503);
 }
}
