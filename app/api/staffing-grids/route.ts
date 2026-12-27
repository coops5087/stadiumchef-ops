import {NextRequest,NextResponse} from "next/server";
import {isOwnerSession,OWNER_COOKIE,sameOrigin} from "../../one-sheet-auth";
import {staffingGrids,publishStaffingGrid,removeStaffingGrid,StaffingGridError} from "../../staffing-grid-store";
import {STAFFING_GRID_MAX_BYTES,validGridId} from "../../staffing-grid-types";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const error=(message:string,status=400)=>NextResponse.json({error:message},{status,headers});
const attempts=new Map<string,{count:number;until:number}>();
function allowUpload(request:NextRequest){
 const now=Date.now(),ip=(request.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();
 for(const [key,item] of attempts)if(item.until<=now)attempts.delete(key);
 const prior=attempts.get(ip);
 if(prior&&prior.count>=15)return false;
 if(attempts.size>=5000&&!prior)return false;
 attempts.set(ip,{count:(prior?.count||0)+1,until:prior?.until||now+15*60*1000});
 return true;
}
export async function GET(){
 try{return NextResponse.json({records:await staffingGrids()},{headers});}catch{return error("Staffing grids are temporarily unavailable.",503);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return error("Upload from the Staffing Grids library.",403);
 if(!request.headers.get("content-type")?.startsWith("multipart/form-data"))return error("Choose a PDF to upload.");
 if(Number(request.headers.get("content-length")||0)>STAFFING_GRID_MAX_BYTES+100_000)return error("Choose a PDF under 4 MB.",413);
 if(!allowUpload(request))return error("Too many uploads. Please try again in 15 minutes.",429);
 try{
  const form=await request.formData();
  const record=await publishStaffingGrid(form);
  return NextResponse.json({record},{status:201,headers});
 }catch(err){
  if(err instanceof StaffingGridError)return error(err.message,err.status);
  console.error("Staffing grid upload failed",err instanceof Error?err.message:"Unknown error");
  return error("Unable to upload this staffing grid. Please try again.",503);
 }
}
export async function DELETE(request:NextRequest){
 if(!sameOrigin(request)||!isOwnerSession(request.cookies.get(OWNER_COOKIE)?.value))return error("Owner access required.",403);
 if(Number(request.headers.get("content-length")||0)>4096)return error("Invalid request.",413);
 const body=await request.json().catch(()=>null);
 if(typeof body?.id!=="string"||!validGridId(body.id))return error("Choose a valid grid.");
 try{return await removeStaffingGrid(body.id)?NextResponse.json({ok:true},{headers}):error("Grid not found.",404);}catch{return error("Unable to remove the grid.",503);}
}
