import { NextRequest, NextResponse } from "next/server";
import { readSession, destination, cookieName, noCache } from "../../../../hub-auth";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest, {params}:{params:Promise<{id:string}>}) {
  const role = readSession(req.cookies.get(cookieName)?.value);
  if (!role) return NextResponse.redirect(new URL("/?access=required",req.url),{status:303,headers:noCache});
  const {id} = await params;
  const url = destination(role,id);
  if (!url) return NextResponse.json({error:"This tool is not available for your access level."},{status:403,headers:noCache});
  return new NextResponse(null,{status:302,headers:{...noCache,Location:url}});
}
