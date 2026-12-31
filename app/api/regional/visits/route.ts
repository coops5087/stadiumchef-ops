import {NextRequest,NextResponse} from "next/server";
import {sameOrigin} from "../../../one-sheet-auth";
import {REGIONAL_AUTH_COOKIE,validRegionalSession} from "../../../regional-auth";
import {cleanText,validVisitId,validItemId,RegionalError,listVisits,getVisit,createVisit,saveTasting,submitVisit} from "../../../regional-store";
import {ACTIVE_ACCOUNT,MAX_REGIONAL_PHOTO} from "../../../regional-types";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const authorized=(r:NextRequest)=>validRegionalSession(r.cookies.get(REGIONAL_AUTH_COOKIE)?.value);
const invalid=(e:unknown)=>e instanceof RegionalError?reply({error:e.message},e.status):reply({error:"Regional storage is temporarily unavailable. Please try again."},503);
export async function GET(request:NextRequest){
 if(!authorized(request))return reply({error:"Unlock Regional Leadership Corner to continue."},401);
 const p=request.nextUrl.searchParams,id=p.get("id");
 if(p.get("account")!==ACTIVE_ACCOUNT)return reply({error:"Account not available."},404);
 try{
  if(id!==null){if(!validVisitId(id))return reply({error:"Invalid visit."},400);return reply({visit:await getVisit(id)});}
  const cursor=p.get("cursor")||undefined,query=p.get("q")||"";
  if((cursor&&cursor.length>1024)||query.length>160)return reply({error:"Invalid search."},400);
  return reply(await listVisits(cursor,query));
 }catch(e){return invalid(e);}
}
export async function POST(request:NextRequest){
 if(!authorized(request))return reply({error:"Unlock Regional Leadership Corner to continue."},401);
 if(!sameOrigin(request))return reply({error:"Open Regional Leadership Corner directly in StadiumOps."},403);
 if(Number(request.headers.get("content-length")||0)>MAX_REGIONAL_PHOTO+40_000)return reply({error:"Photo is too large."},413);
 try{
  const type=request.headers.get("content-type")||"";
  if(type.startsWith("multipart/form-data")){
   const f=await request.formData();
   const id=f.get("id"),itemId=f.get("itemId"),rev=f.get("revision");
   if(f.get("account")!==ACTIVE_ACCOUNT||!validVisitId(id)||!validItemId(itemId)||typeof rev!=="string"||!/^\d{1,8}$/.test(rev))return reply({error:"Invalid tasting."},400);
   const input={id:itemId,food:cleanText(f.get("food"),140,"food item"),location:cleanText(f.get("location"),140,"location"),taster:cleanText(f.get("taster"),120,"taster name"),notes:cleanText(f.get("notes"),2000,"notes",false)};
   const photo=f.get("photo");let bytes:Uint8Array|null=null;
   if(photo!==null){
    if(typeof photo==="string"||photo.type!=="image/jpeg"||photo.size>MAX_REGIONAL_PHOTO||photo.size<4)return reply({error:"Choose a valid photo."},400);
    bytes=new Uint8Array(await photo.arrayBuffer());
    if(bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return reply({error:"Choose a valid JPEG photo."},400);
   }
   return reply({visit:await saveTasting(id,Number(rev),input,bytes,f.get("removePhoto")==="true")});
  }
  if(!type.startsWith("application/json"))return reply({error:"Invalid request."},400);
  const raw=await request.text();if(raw.length>4096)return reply({error:"Invalid request."},413);
  const b=JSON.parse(raw);
  if(b?.account!==ACTIVE_ACCOUNT||!validVisitId(b.id))return reply({error:"Invalid visit."},400);
  if(b.action==="create")return reply({visit:await createVisit(b.id,cleanText(b.title,140,"visit name",false),cleanText(b.lead,100,"visit lead",false))});
  if(b.action==="submit"&&Number.isSafeInteger(b.revision)&&b.revision>=0)return reply({visit:await submitVisit(b.id,b.revision)});
  return reply({error:"Invalid request."},400);
 }catch(e){if(e instanceof SyntaxError)return reply({error:"Invalid request."},400);return invalid(e);}
}
