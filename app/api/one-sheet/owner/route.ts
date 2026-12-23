import { NextRequest, NextResponse } from "next/server";
import { isOwnerSession, newOwnerSession, OWNER_AGE, OWNER_COOKIE, sameOrigin, verifyOwnerPassword } from "../../../one-sheet-auth";
import { inspectPdf, validateEvents } from "../../../one-sheet-parser";
import { publishSheet } from "../../../one-sheet-store";
import { saveCartTag } from "../../../cart-tag-store";
import { publishCalendar } from "../../../calendar-store";
import { MAX_PDF_BYTES } from "../../../one-sheet-types";

export const runtime = "nodejs";
export const maxDuration = 30;
const headers = {"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"};
const err = (error: string, status = 400) => NextResponse.json({error},{status,headers});
// Limit repeated password guesses within a warm server instance.
const failures = new Map<string,{count:number;until:number}>();
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return err("Request not allowed.",403);
  const action = request.nextUrl.searchParams.get("action");
  if (action === "login") {
    if (Number(request.headers.get("content-length") || 0) > 4096) return err("Invalid password.",400);
    const now=Date.now(), ip=request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    for (const [key,row] of failures) if (row.until<=now) failures.delete(key);
    const existing=failures.get(ip);
    if (existing && existing.count>=8) return err("Too many attempts. Try again in 10 minutes.",429);
    const body = await request.json().catch(() => null);
    if (!await verifyOwnerPassword(body?.password)) {
      if (failures.size<5000 || existing) failures.set(ip,{count:(existing?.count||0)+1,until:existing?.until||now+600000});
      return err("Incorrect password.",401);
    }
    failures.delete(ip);
    const response = NextResponse.json({ok:true},{headers});
    response.cookies.set(OWNER_COOKIE, newOwnerSession(), {httpOnly:true,secure:true,sameSite:"strict",maxAge:OWNER_AGE,path:"/"});
    return response;
  }
  if (action === "logout") {
    const response = NextResponse.json({ok:true},{headers});
    response.cookies.set(OWNER_COOKIE,"",{httpOnly:true,secure:true,sameSite:"strict",maxAge:0,path:"/"});
    return response;
  }
  if (!isOwnerSession(request.cookies.get(OWNER_COOKIE)?.value)) return err("Please sign in as the owner.",401);
  if (action !== "inspect" && action !== "publish" && action !== "calendar" && action !== "cart-tag") return err("Unknown action.");
  if (Number(request.headers.get("content-length") || 0) > MAX_PDF_BYTES+100_000) return err("Choose a PDF under 4 MB.",413);
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return err("Choose a PDF file.");
    if (action === "cart-tag") { await saveCartTag(file,String(form.get("department"))); return NextResponse.json({ok:true},{headers}); }
    if (action === "calendar") return NextResponse.json(await publishCalendar(file,String(form.get("firstMonth"))),{headers});
    const inspected = await inspectPdf(file);
    if (action === "inspect") return NextResponse.json(inspected,{headers});
    let input: unknown;
    try { input = JSON.parse(String(form.get("events"))); } catch { return err("Confirm the event names and dates first."); }
    const events = validateEvents(input, inspected.pages);
    return NextResponse.json({publication:await publishSheet(file,events)},{headers});
  } catch (error) {
    console.error("One-sheet operation failed:", error instanceof Error ? error.message : "Unknown error");
    const msg = error instanceof Error ? error.message : "";
    const safe = /^(Choose a |Every event|Enter at least|Select the month)/.test(msg) ? msg : "The PDF could not be processed or saved. Please select a readable PDF and try again.";
    return err(safe, 422);
  }
}
