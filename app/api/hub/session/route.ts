import { NextResponse } from "next/server";
export const dynamic="force-dynamic";
// Device activation is retired. The old session does not grant management access.
function retired(){
  const res=NextResponse.json({message:"Stadium Ops is now open. Management tools require the shared password."},{status:410,headers:{"Cache-Control":"no-store"}});
  res.cookies.set("stadium_ops_session","",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:0});
  return res;
}
export const GET=retired;
export const POST=retired;
export const DELETE=retired;
