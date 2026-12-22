import { NextRequest, NextResponse } from "next/server";
import { authenticate, createSession, readSession, available, authorized, shareLinks, cookieName, lifetime, noCache, type Role } from "../../../hub-auth";
export const dynamic = "force-dynamic";
function status(role: Role | null) {
  return { role, available: role ? available(role) : [], authorized: role ? authorized(role) : [], shares: role ? shareLinks(role) : undefined };
}
function validOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return url.host === req.headers.get("host") &&
      (url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1","localhost"].includes(url.hostname)));
  } catch { return false; }
}
export function GET(req: NextRequest) {
  return NextResponse.json(status(readSession(req.cookies.get(cookieName)?.value)), {headers:noCache});
}
export async function POST(req: NextRequest) {
  if (!validOrigin(req)) return NextResponse.json({error:"Request not authorized."},{status:403,headers:noCache});
  let body: { token?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({error:"Invalid access link."},{status:400,headers:noCache}); }
  const role = authenticate(body?.token);
  if (!role) return NextResponse.json({error:"This access link is invalid or expired."}, {status:401,headers:noCache});
  const res = NextResponse.json(status(role),{headers:noCache});
  res.cookies.set(cookieName,createSession(role),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:lifetime});
  return res;
}
export function DELETE(req: NextRequest) {
  if (!validOrigin(req)) return NextResponse.json({error:"Request not authorized."},{status:403,headers:noCache});
  const res = NextResponse.json(status(null),{headers:noCache});
  res.cookies.set(cookieName,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:0});
  return res;
}
