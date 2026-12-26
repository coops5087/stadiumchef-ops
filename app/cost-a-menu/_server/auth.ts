import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { isOwnerSession, verifyOwnerPassword, OWNER_COOKIE } from "../../one-sheet-auth";
import { validatePassword } from "../../hub-auth";

export const COOKIE = "stadium_costing_v2_session";
export const AGE = 8 * 60 * 60;
export type Role = "admin" | "manager";
const secret = () => process.env.COSTING_SESSION_SECRET || "";
const hashFormat = (x: string) => /^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{86}$/.test(x);
export function mode() {
  const m = process.env.COSTING_ENV;
  if (m === "preview" && process.env.VERCEL_ENV !== "production") return "preview";
  if (m === "production" && process.env.VERCEL_ENV === "production") return "production";
  return null;
}
// Temporary production access policy approved by the owner. The private Blob
// remains private; the application route is intentionally accessible without a
// session until this setting is reverted.
export function publicCostingEnabled() { return mode()==="production"; }
export function configured() {
  return !!mode() && /^[A-Za-z0-9_-]{43,128}$/.test(secret()) &&
    (mode() === "preview" ? hashFormat(process.env.COSTING_ADMIN_HASH || "") : hashFormat(process.env.ONE_SHEET_OWNER_PASSWORD_HASH || ""));
}
function equal(x: Buffer, y: Buffer) { return x.length === y.length && timingSafeEqual(x,y); }
async function check(password: string, hash: string) {
  if (!hashFormat(hash)) return false;
  const [salt, encoded] = hash.split(".");
  try {
    const computed = await new Promise<Buffer>((resolve,reject)=>scrypt(password,Buffer.from(salt,"base64url"),64,(e,key)=>e?reject(e):resolve(key)));
    return equal(computed,Buffer.from(encoded,"base64url"));
  } catch { return false; }
}
const sign = (data: string) => createHmac("sha256",secret()).update("costing:v1:" + mode() + ":" + data).digest("base64url");
export function makeSession(role: Role) {
  const v = role + "." + (Math.floor(Date.now()/1000)+AGE) + "." + randomBytes(24).toString("base64url");
  return v + "." + sign(v);
}
export async function login(password: unknown): Promise<Role | null> {
  if (!configured() || typeof password !== "string" || password.length < 1 || password.length > 128) return null;
  const admin=mode()==="preview"?await check(password,process.env.COSTING_ADMIN_HASH!):await verifyOwnerPassword(password);
  if (admin) return "admin";
  const manager=mode()==="preview"?await check(password,process.env.COSTING_CHEF_HASH||""):await validatePassword(password);
  return manager ? "manager" : null;
}
export function role(req: NextRequest): Role | null {
  if (!configured()) return null;
  if (mode()==="production" && isOwnerSession(req.cookies.get(OWNER_COOKIE)?.value)) return "admin";
  const value=req.cookies.get(COOKIE)?.value;
  if (!value) return null;
  const [r,expiry,nonce,sig,...rest]=value.split(".");
  if (rest.length || (r!=="admin" && r!=="manager") || !/^\d+$/.test(expiry) || !/^[A-Za-z0-9_-]{32}$/.test(nonce||"") || !/^[A-Za-z0-9_-]{43}$/.test(sig||"")) return null;
  const now=Math.floor(Date.now()/1000), exp=Number(expiry);
  return exp>now && exp<=now+AGE && equal(Buffer.from(sig),Buffer.from(sign(r+"."+expiry+"."+nonce))) ? r : null;
}
export function requestOrigin(req: NextRequest) {
  // Browser-controlled Fetch Metadata rejects cross-origin requests even when
  // an Origin header is omitted or serialized as null by a referrer policy.
  const site=req.headers.get("sec-fetch-site");
  if(site && site!=="same-origin")return false;
  const raw=req.headers.get("origin");
  if(!raw || raw==="null")return site==="same-origin";
  try {
    const origin=new URL(raw);
    if(origin.protocol!=="https:" && !(origin.protocol==="http:" && ["localhost","127.0.0.1"].includes(origin.hostname)))return false;
    const allowed=new Set([req.headers.get("host"),req.nextUrl.host,process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL,"stadiumops-app.vercel.app","stadiumchef-ops.vercel.app"].filter(Boolean));
    return allowed.has(origin.host) || site==="same-origin";
  } catch { return false; }
}
export const loginKey=(req: NextRequest,action="login")=>createHmac("sha256",secret()).update("attempt:"+action+":"+((req.headers.get("x-vercel-forwarded-for")||req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim())+":"+Math.floor(Date.now()/600000)).digest("hex");

export type ToolScope = "prices" | "copy";
export const TOOL_AGE = 30 * 60;
export function toolCookie(scope:ToolScope){ return "stadium_costing_unlock_"+scope; }
export function toolPinConfigured(){return configured() && hashFormat(process.env.COSTING_TOOLS_PIN_HASH||"");}
export async function verifyToolPin(password:unknown){
  return toolPinConfigured() && typeof password==="string" && /^[0-9]{4}$/.test(password) &&
    await check(password,process.env.COSTING_TOOLS_PIN_HASH||"");
}
function toolSign(payload:string){
  return createHmac("sha256",secret()).update("costing:protected-tool:v1:"+mode()+":"+payload).digest("base64url");
}
export function makeToolSession(scope:ToolScope){
  const payload=scope+"."+Math.floor(Date.now()/1000+TOOL_AGE)+"."+randomBytes(24).toString("base64url");
  return payload+"."+toolSign(payload);
}
export function toolUnlocked(req:NextRequest,scope:ToolScope){
  if(!toolPinConfigured())return false;
  const value=req.cookies.get(toolCookie(scope))?.value;
  if(!value)return false;
  const [s,expiry,nonce,sig,...rest]=value.split(".");
  if(rest.length||s!==scope||!/^\d+$/.test(expiry)||!/^[-\w]{32}$/.test(nonce||"")||!/^[-\w]{43}$/.test(sig||""))return false;
  const now=Math.floor(Date.now()/1000),exp=Number(expiry);
  return exp>now&&exp<=now+TOOL_AGE&&equal(Buffer.from(sig),Buffer.from(toolSign(s+"."+expiry+"."+nonce)));
}
