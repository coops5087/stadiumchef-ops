import {NextRequest,NextResponse} from "next/server";
import {validMaintenanceSession,MAINTENANCE_AUTH_COOKIE} from "../../../maintenance-auth";
import {validId} from "../../../maintenance-types";
import {maintenancePhoto} from "../../../maintenance-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(request:NextRequest){
 if(!validMaintenanceSession(request.cookies.get(MAINTENANCE_AUTH_COOKIE)?.value))return new NextResponse(null,{status:401,headers});
 const id=request.nextUrl.searchParams.get("id");
 if(!validId(id))return new NextResponse(null,{status:400,headers});
 try{
  const file=await maintenancePhoto(id);
  if(!file||file.statusCode!==200)return new NextResponse(null,{status:404,headers});
  return new NextResponse(file.stream,{headers:{...headers,"Content-Type":"image/jpeg","Content-Disposition":'inline; filename="equipment-photo.jpg"'}});
 }catch{return new NextResponse(null,{status:503,headers});}
}
