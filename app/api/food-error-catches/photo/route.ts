import {NextRequest,NextResponse} from "next/server";
import {CATCH_AUTH_COOKIE,validCatchSession} from "../../../food-error-catch-auth";
import {catchId} from "../../../food-error-catch-types";
import {catchPhoto} from "../../../food-error-catch-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(request:NextRequest){
 if(!validCatchSession(request.cookies.get(CATCH_AUTH_COOKIE)?.value))return new NextResponse(null,{status:401,headers});
 const id=request.nextUrl.searchParams.get("id");
 if(!catchId(id))return new NextResponse(null,{status:400,headers});
 try{
  const image=await catchPhoto(id);
  if(!image||image.statusCode!==200)return new NextResponse(null,{status:404,headers});
  return new NextResponse(image.stream,{headers:{...headers,"Content-Type":"image/jpeg","Content-Disposition":'inline; filename="food-error-catch.jpg"'}});
 }catch{return new NextResponse(null,{status:503,headers});}
}
