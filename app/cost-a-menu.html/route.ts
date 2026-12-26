import { NextRequest, NextResponse } from "next/server";
import { configured, role, publicCostingEnabled } from "../cost-a-menu/_server/auth";
import { asset } from "../cost-a-menu/_server/shared-store";
import { protectToolSections } from "../cost-a-menu/_server/protected-controls";
import { privateHeaders } from "../cost-a-menu/_server/shared-http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
  if(!configured())return new NextResponse("Cost a Menu Item is unavailable.",{status:503,headers:privateHeaders});
  if(!publicCostingEnabled()&&!role(req))return new NextResponse(null,{status:303,headers:{...privateHeaders,Location:"/cost-a-menu/login"}});
  try{
    const file=await asset();
    if(!file||file.statusCode!==200)throw new Error("Asset unavailable");
    const html=protectToolSections((await new Response(file.stream).text()).replace("<title>Cost a Menu</title>","<title>Cost a Menu Item</title>"),req);
    return new NextResponse(html,{headers:{...privateHeaders,"Referrer-Policy":"same-origin","Content-Type":"text/html; charset=utf-8","Content-Disposition":"inline","X-Frame-Options":"SAMEORIGIN","Content-Security-Policy":"default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' blob: data:; worker-src 'self' blob:; frame-src 'self' blob: data:; media-src 'self' blob: data:; form-action 'self'; frame-ancestors 'self'; base-uri 'none'; object-src 'none'"}});
  }catch{return new NextResponse("Cost a Menu Item is temporarily unavailable.",{status:503,headers:privateHeaders});}
}
