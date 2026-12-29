import { NextRequest, NextResponse } from "next/server";
import { destination, noCache, passwordConfigured, validatePassword } from "../../../../hub-auth";
import { isLinkId, isProtectedLink } from "../../../../ops-link-config";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
function redirect(location:string, status=303) {
  return new NextResponse(null,{status,headers:{...noCache,Location:location}});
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
  return redirect(url,303);
}
