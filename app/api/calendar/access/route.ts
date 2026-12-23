import { NextRequest,NextResponse } from "next/server";
import { CAL_COOKIE,CAL_AGE,newCalendarSession,verifyCalendarPassword } from "../../../calendar-auth";
import { sameOrigin } from "../../../one-sheet-auth";
export const runtime="nodejs";
export async function POST(request:NextRequest){
  const headers={"Cache-Control":"no-store"};
  if(!sameOrigin(request))return NextResponse.json({error:"Request not allowed."},{status:403,headers});
  const body=await request.json().catch(()=>null);
  if(!await verifyCalendarPassword(body?.password))return NextResponse.json({error:"Incorrect calendar password."},{status:401,headers});
  const response=NextResponse.json({ok:true},{headers});
  response.cookies.set(CAL_COOKIE,newCalendarSession(),{httpOnly:true,secure:true,sameSite:"strict",maxAge:CAL_AGE,path:"/"});
  return response;
}
