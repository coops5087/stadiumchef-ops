import {NextRequest,NextResponse} from "next/server";
import {CATCH_AUTH_COOKIE,validCatchSession} from "../../food-error-catch-auth";
import {sameOrigin} from "../../one-sheet-auth";
import {catchId,MAX_CATCH_PHOTO} from "../../food-error-catch-types";
import {CatchError,cleanCatchText,createCatch,listCatches} from "../../food-error-catch-store";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const fail=(message:string,status=400)=>reply({error:message},status);
const attempts=new Map<string,{count:number;until:number}>();
function allowReport(r:NextRequest){
 const now=Date.now(),ip=(r.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();
 for(const [key,value] of attempts)if(value.until<=now)attempts.delete(key);
 const previous=attempts.get(ip);
 if((previous&&previous.count>=30)||(!previous&&attempts.size>=5000))return false;
 attempts.set(ip,{count:(previous?.count||0)+1,until:previous?.until||now+60_000});return true;
}
function failure(e:unknown){
 if(e instanceof CatchError)return fail(e.message,e.status);
 console.error("Food Error Catch failed",e instanceof Error?e.name:"unknown");
 return fail("Unable to save or load reports. Please retry.",503);
}
export async function GET(request:NextRequest){
 if(!validCatchSession(request.cookies.get(CATCH_AUTH_COOKIE)?.value))return fail("Unlock Food Error Catch review first.",401);
 try{return reply({records:await listCatches()});}catch(e){return failure(e);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return fail("Open Food Error Catch directly in StadiumOps.",403);
 if(!request.headers.get("content-type")?.startsWith("multipart/form-data"))return fail("Invalid report format.");
 if(Number(request.headers.get("content-length")||0)>MAX_CATCH_PHOTO+20_000)return fail("Photo is too large.",413);
 if(!allowReport(request))return fail("Too many reports. Please wait a moment.",429);
 try{
  let form:FormData;try{form=await request.formData();}catch{return fail("Invalid report format.");}
  const id=form.get("id");if(!catchId(id))return fail("Invalid report identifier.");
  const name=cleanCatchText(form.get("name"),100,"name");
  const location=cleanCatchText(form.get("location"),150,"location");
  const description=cleanCatchText(form.get("description"),2000,"description");
  const file=form.get("photo");let photo:Uint8Array|null=null;
  if(file!==null){
   if(typeof file==="string"||file.type!=="image/jpeg"||file.size<4||file.size>MAX_CATCH_PHOTO)return fail("Choose a valid photo under 1 MB.");
   photo=new Uint8Array(await file.arrayBuffer());
   if(photo[0]!==255||photo[1]!==216||photo[photo.length-2]!==255||photo[photo.length-1]!==217)return fail("Choose a valid JPEG photo.");
  }
  const saved=await createCatch({id,name,location,description},photo);
  return reply({receipt:{id:saved.id,createdAt:saved.createdAt}},201);
 }catch(e){return failure(e);}
}
