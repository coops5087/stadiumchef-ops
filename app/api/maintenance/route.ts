import {NextRequest,NextResponse} from "next/server";
import {MAINTENANCE_AUTH_COOKIE,validMaintenanceSession} from "../../maintenance-auth";
import {sameOrigin} from "../../one-sheet-auth";
import {LEGACY_AREAS,MAX_PHOTO_BYTES,validId} from "../../maintenance-types";
import {MaintenanceError,clean,createOrder,maintenanceOrders,updateOrder} from "../../maintenance-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(value:unknown,status=200)=>NextResponse.json(value,{status,headers});
const error=(message:string,status=400)=>reply({error:message},status);
const authorized=(r:NextRequest)=>validMaintenanceSession(r.cookies.get(MAINTENANCE_AUTH_COOKIE)?.value);
const attempts=new Map<string,{count:number;until:number}>();
function allowReport(request:NextRequest){
 const now=Date.now(),ip=(request.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();
 for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
 const prior=attempts.get(ip);
 if((prior&&prior.count>=60)||(!prior&&attempts.size>=5000))return false;
 attempts.set(ip,{count:(prior?.count||0)+1,until:prior?.until||now+60_000});return true;
}
function failure(e:unknown){if(e instanceof MaintenanceError)return error(e.message,e.status);console.error("Maintenance request failed",e instanceof Error?e.name:"unknown");return error("Unable to save or load work orders. Please retry.",503);}
export async function GET(request:NextRequest){
 if(!authorized(request))return error("Unlock Maintenance Management first.",401);
 try{return reply({records:await maintenanceOrders()});}catch(e){return failure(e);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return error("Open Maintenance Request directly in StadiumOps.",403);
 if(!request.headers.get("content-type")?.startsWith("multipart/form-data"))return error("Invalid report format.");
 if(Number(request.headers.get("content-length")||0)>MAX_PHOTO_BYTES+20_000)return error("Photo is too large.",413);
 if(!allowReport(request))return error("Too many reports. Please wait a moment.",429);
 try{
  const form=await request.formData(),id=form.get("id");
  if(!validId(id))return error("Invalid request identifier.");
  // Accept an older cached form during rollout without losing its area.
  const area=form.has("area")?clean(form.get("area"),60,"area",true):undefined;
  if(area&&!LEGACY_AREAS.includes(area))return error("Choose a valid area.");
  const location=clean(form.get("location"),150,"location",!area||area==="Other");
  const equipment=clean(form.get("equipment"),150,"piece of equipment",true);
  const description=clean(form.get("description"),2000,"issue description",true);
  const file=form.get("photo");let photo:Uint8Array|null=null;
  if(file!==null){
   if(typeof file==="string"||file.type!=="image/jpeg"||file.size<4||file.size>MAX_PHOTO_BYTES)return error("Choose a valid photo under 1 MB.");
   photo=new Uint8Array(await file.arrayBuffer());
   if(photo[0]!==255||photo[1]!==216||photo[photo.length-2]!==255||photo[photo.length-1]!==217)return error("Choose a valid JPEG photo.");
  }
  const record=await createOrder({id,...(area?{area}:{}),location,equipment,description},photo);
  return reply({receipt:{id:record.id,createdAt:record.createdAt}},201);
 }catch(e){return failure(e);}
}
export async function PATCH(request:NextRequest){
 if(!sameOrigin(request))return error("Open Maintenance Management directly in StadiumOps.",403);
 if(!authorized(request))return error("Unlock Maintenance Management first.",401);
 if(!request.headers.get("content-type")?.startsWith("application/json")||Number(request.headers.get("content-length")||0)>8192)return error("Invalid update.");
 try{
  const raw=await request.text();if(raw.length>8192)return error("Update too large.",413);
  let body;try{body=JSON.parse(raw);}catch{return error("Invalid update.");}
  if(!validId(body?.id)||body.status!=="fixed")return error("Choose a valid work order status.");
  const by=clean(body.by??"",100,"manager name"),note=clean(body.note??"",1000,"update note");
  return reply({record:await updateOrder(body.id,body.status,by,note)});
 }catch(e){return failure(e);}
}

