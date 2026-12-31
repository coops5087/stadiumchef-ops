import {NextRequest,NextResponse} from "next/server";
import {REGIONAL_AUTH_COOKIE,validRegionalSession} from "../../../regional-auth";
import {validVisitId,validItemId,regionalPhoto} from "../../../regional-store";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(request:NextRequest){
 if(!validRegionalSession(request.cookies.get(REGIONAL_AUTH_COOKIE)?.value))return new NextResponse(null,{status:401,headers});
 const id=request.nextUrl.searchParams.get("visit"),item=request.nextUrl.searchParams.get("item");
 if(!validVisitId(id)||!validItemId(item))return new NextResponse(null,{status:400,headers});
 try{
  const photo=await regionalPhoto(id,item);if(!photo||photo.statusCode!==200)return new NextResponse(null,{status:404,headers});
  return new NextResponse(photo.stream,{headers:{...headers,"Content-Type":"image/jpeg","Content-Disposition":'inline; filename="tasting.jpg"'}});
 }catch{return new NextResponse(null,{status:503,headers});}
}
