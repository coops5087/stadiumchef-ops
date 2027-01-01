import { NextRequest, NextResponse } from "next/server";
import { createHash,createHmac } from "node:crypto";
import { destination, noCache, passwordConfigured, validatePassword } from "../../../../hub-auth";
import { isLinkId, isProtectedLink } from "../../../../ops-link-config";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
function redirect(location:string, status=303) {
  return new NextResponse(null,{status,headers:{...noCache,Location:location}});
}
// A short-lived event-management grant binds to the existing read-only link.
// The service key stays on the server; existing standalone viewer links
// remain read-only and cannot create or close an event on their own.
function hotBoxManagementUrl(url:string):string {
  const secret=process.env.HOT_BOX_ADMIN_SERVICE_KEY;
  if(!secret)return url;
  const target=new URL(url),fragment=new URLSearchParams(target.hash.slice(1));
  const viewer=target.pathname.match(/^\/dashboard\/([A-Za-z0-9_-]{32})$/)?.[1]||fragment.get("view");
  if(!viewer||!/^[A-Za-z0-9_-]{32}$/.test(viewer))return url;
  const exp=String(Date.now()+12*60*60*1000);
  const digest=createHash("sha256").update(viewer).digest("hex");
  const signingKey=createHash("sha256").update(secret).digest("hex");
  const signature=createHmac("sha256",signingKey).update("hot-box-manage:v1:"+exp+":"+digest).digest("hex");
  fragment.set("manage",exp+"."+signature);target.hash=fragment.toString();
  return target.href;
}
function promptUrl(id:string,error?:string){
  return "/unlock/"+encodeURIComponent(id)+(error?"?error="+error:"");
}
function sameOrigin(req:NextRequest){
  const origin=req.headers.get("origin");
  try{
    if(origin&&origin!=="null"){
      const url=new URL(origin);
      return url.host===req.headers.get("host")&&(url.protocol==="https:"||(url.protocol==="http:"&&["localhost","127.0.0.1"].includes(url.hostname)));
    }
    return req.headers.get("sec-fetch-site")==="same-origin";
  }catch{return false;}
}
export async function GET(_req:NextRequest,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!isLinkId(id))return NextResponse.json({error:"Tool not found."},{status:404,headers:noCache});
  if(isProtectedLink(id))return redirect(promptUrl(id));
  const url=destination(id);
  if(!url)return NextResponse.json({error:"This tool is temporarily unavailable."},{status:503,headers:noCache});
  return redirect(url,302);
}
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!isLinkId(id)||!isProtectedLink(id))return NextResponse.json({error:"Tool not found."},{status:404,headers:noCache});
  if(!sameOrigin(req))return NextResponse.json({error:"Open the management PIN prompt in StadiumOps."},{status:403,headers:noCache});
  if(!passwordConfigured())return redirect(promptUrl(id,"unavailable"));
  if(Number(req.headers.get("content-length")||0)>4096)return redirect(promptUrl(id,"incorrect"));
  let password:FormDataEntryValue|null=null;
  try{password=(await req.formData()).get("password");}catch{return redirect(promptUrl(id,"incorrect"));}
  if(!await validatePassword(password))return redirect(promptUrl(id,"incorrect"));
  const url=destination(id);
  if(!url)return redirect(promptUrl(id,"unavailable"));
  return redirect(id==="push-manager"?hotBoxManagementUrl(url):url,303);
}
