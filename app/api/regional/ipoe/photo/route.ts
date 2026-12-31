import {NextRequest,NextResponse} from "next/server";
import {REGIONAL_AUTH_COOKIE,validRegionalSession} from "../../../../regional-auth";
import {accountId} from "../../../../ipoe-model";
import {validVisitId} from "../../../../regional-store";
import {validMeasure,auditPhoto} from "../../../../ipoe-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(request:NextRequest){
 if(!validRegionalSession(request.cookies.get(REGIONAL_AUTH_COOKIE)?.value))return new NextResponse(null,{status:401,headers});
 const p=request.nextUrl.searchParams,account=p.get("account"),id=p.get("id"),key=p.get("key");
 if(!accountId(account)||!validVisitId(id)||!validMeasure(key))return new NextResponse(null,{status:400,headers});
 try{
  const photo=await auditPhoto(account,id,key);if(!photo||photo.statusCode!==200)return new NextResponse(null,{status:404,headers});
  return new NextResponse(photo.stream,{headers:{...headers,"Content-Type":"image/jpeg","Content-Disposition":'inline; filename="ipoe-evidence.jpg"'}});
 }catch{return new NextResponse(null,{status:503,headers});}
}
