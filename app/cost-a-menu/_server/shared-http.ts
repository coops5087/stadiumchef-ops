import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { configured, role, requestOrigin, publicCostingEnabled, toolUnlocked } from "./auth";
export const privateHeaders = {
  "Cache-Control":"private, no-store, max-age=0",
  "Pragma":"no-cache","Expires":"0","Vary":"Cookie",
  "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer",
  "X-Robots-Tag":"noindex, nofollow, noarchive"
};
export function json(data: unknown, status=200) {
  return NextResponse.json(data,{status,headers:privateHeaders});
}
export function authorize(req:NextRequest, mutation=false, admin=false) {
  if (!configured()) return json({error:"Cost a Menu Item is unavailable."},503);
  const current=role(req);
  if (admin && current!=="admin" && !toolUnlocked(req,"prices")) return json({error:"Unlock Update vendor prices with the Stadium Ops PIN first."},current?403:401);
  if (!publicCostingEnabled() && !current) return json({error:"Please sign in to Cost a Menu Item."},401);
  if (mutation && !requestOrigin(req)) return json({error:"Open Cost a Menu Item directly in Stadium Ops."},403);
  return null;
}
export class Invalid extends Error {}
export async function body(req:NextRequest,max:number) {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new Invalid("Expected JSON.");
  if (Number(req.headers.get("content-length")||0)>max) throw new Invalid("Request too large.");
  const raw=await req.text();
  if (Buffer.byteLength(raw)>max) throw new Invalid("Request too large.");
  try { return {value:JSON.parse(raw),raw}; } catch { throw new Invalid("Invalid JSON."); }
}
export function fail(e:unknown) { return e instanceof Invalid?json({error:e.message},400):json({error:"Shared storage is unavailable. Please try again."},503); }
