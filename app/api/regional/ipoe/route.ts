import {NextRequest,NextResponse} from "next/server";
import {sameOrigin} from "../../../one-sheet-auth";
import {REGIONAL_AUTH_COOKIE,validRegionalSession} from "../../../regional-auth";
import {cleanText,validVisitId,RegionalError} from "../../../regional-store";
import {MAX_REGIONAL_PHOTO} from "../../../regional-types";
import {accountId} from "../../../ipoe-model";
import {validMeasure,validDate,getAudit,listAudits,createAudit,parseAnswer,saveAnswer,saveOverall,submitAudit,parseAction,saveAction} from "../../../ipoe-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const authorized=(r:NextRequest)=>validRegionalSession(r.cookies.get(REGIONAL_AUTH_COOKIE)?.value);
const denied=(e:unknown)=>e instanceof RegionalError?reply({error:e.message},e.status):reply({error:"I.P.O.E. storage is temporarily unavailable. Please retry."},503);
export async function GET(request:NextRequest){
 if(!authorized(request))return reply({error:"Unlock Regional Leadership Corner to continue."},401);
 const p=request.nextUrl.searchParams,account=p.get("account"),id=p.get("id"),cursor=p.get("cursor")||undefined,query=p.get("q")||"";
 if(!accountId(account))return reply({error:"Account unavailable."},404);
 if((cursor&&cursor.length>1024)||query.length>160)return reply({error:"Invalid search."},400);
 try{
  if(id!==null){if(!validVisitId(id))return reply({error:"Invalid audit."},400);return reply({audit:await getAudit(account,id)});}
  return reply(await listAudits(account,cursor,query));
 }catch(e){return denied(e);}
}
export async function POST(request:NextRequest){
 if(!authorized(request))return reply({error:"Unlock Regional Leadership Corner to continue."},401);
 if(!sameOrigin(request))return reply({error:"Open I.P.O.E. directly in StadiumOps."},403);
 if(Number(request.headers.get("content-length")||0)>MAX_REGIONAL_PHOTO+40000)return reply({error:"Request too large."},413);
 try{
  const type=request.headers.get("content-type")||"";
  if(type.startsWith("multipart/form-data")){
   const f=await request.formData(),account=f.get("account"),id=f.get("id"),key=f.get("key"),rev=f.get("revision"),raw=f.get("answer");
   if(!accountId(account)||!validVisitId(id)||!validMeasure(key)||typeof rev!=="string"||!/^\d{1,8}$/.test(rev)||typeof raw!=="string"||raw.length>10000)return reply({error:"Invalid measure."},400);
   const input=parseAnswer(key,JSON.parse(raw));const file=f.get("photo");let bytes:Uint8Array|null=null;
   if(file!==null){
    if(typeof file==="string"||file.type!=="image/jpeg"||file.size>MAX_REGIONAL_PHOTO||file.size<4)return reply({error:"Choose a valid photo."},400);
    bytes=new Uint8Array(await file.arrayBuffer());
    if(bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return reply({error:"Choose a valid JPEG photo."},400);
   }
   return reply({audit:await saveAnswer(account,id,Number(rev),key,input,bytes,f.get("removePhoto")==="true")});
  }
  if(!type.startsWith("application/json"))return reply({error:"Invalid request."},400);
  const raw=await request.text();if(raw.length>16000)return reply({error:"Invalid request."},413);
  const b=JSON.parse(raw);
  if(!accountId(b?.account)||!validVisitId(b.id))return reply({error:"Invalid audit."},400);
  if(b.action==="create"){
   if(!validDate(b.auditDate))return reply({error:"Choose a valid audit date."},400);
   return reply({audit:await createAudit(b.account,b.id,cleanText(b.period,140,"review period"),cleanText(b.reviewer,120,"reviewer"),b.auditDate)});
  }
  if(!Number.isSafeInteger(b.revision)||b.revision<0)return reply({error:"Invalid version."},400);
  if(b.action==="overall")return reply({audit:await saveOverall(b.account,b.id,b.revision,cleanText(b.overallNotes,3000,"overall evidence",false))});
  if(b.action==="submit")return reply({audit:await submitAudit(b.account,b.id,b.revision)});
  if(b.action==="action"&&validMeasure(b.key))return reply({audit:await saveAction(b.account,b.id,b.revision,b.key,parseAction(b.details))});
  return reply({error:"Invalid request."},400);
 }catch(e){if(e instanceof SyntaxError)return reply({error:"Invalid request."},400);return denied(e);}
}
