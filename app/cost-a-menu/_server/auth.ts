import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { isOwnerSession, verifyOwnerPassword, OWNER_COOKIE } from "../../one-sheet-auth";

export const COOKIE = "stadium_costing_session";
export const AGE = 8 * 60 * 60;
export type Role = "chef" | "admin";
const secret = () => process.env.COSTING_SESSION_SECRET || "";
const hashFormat = (x: string) => /^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{86}$/.test(x);
export function mode() {
  const m = process.env.COSTING_ENV;
  if (m === "preview" && process.env.VERCEL_ENV !== "production") return "preview";
  if (m === "production" && process.env.VERCEL_ENV === "production") return "production";
  return null;
}
export function configured() {
  return !!mode() && /^[A-Za-z0-9_-]{43,128}$/.test(secret()) &&
    hashFormat(process.env.COSTING_CHEF_HASH || "") &&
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
  const [chef,admin] = await Promise.all([check(password,process.env.COSTING_CHEF_HASH!),mode()==="preview"?check(password,process.env.COSTING_ADMIN_HASH!):verifyOwnerPassword(password)]);
  return admin ? "admin" : chef ? "chef" : null;
}
export function role(req: NextRequest): Role | null {
  if (!configured()) return null;
  if (mode()==="production" && isOwnerSession(req.cookies.get(OWNER_COOKIE)?.value)) return "admin";
  const value=req.cookies.get(COOKIE)?.value;
  if (!value) return null;
  const [r,expiry,nonce,sig,...rest]=value.split(".");
  if (rest.length || (r!=="chef"&&r!=="admin") || !/^\d+$/.test(expiry) || !/^[A-Za-z0-9_-]{32}$/.test(nonce||"") || !/^[A-Za-z0-9_-]{43}$/.test(sig||"")) return null;
  const now=Math.floor(Date.now()/1000), exp=Number(expiry);
  return exp>now && exp<=now+AGE && equal(Buffer.from(sig),Buffer.from(sign(r+"."+expiry+"."+nonce))) ? r : null;
}
export function requestOrigin(req: NextRequest) {
  try {
    const origin = new URL(req.headers.get("origin") || "");
    const host = req.headers.get("host");
    return origin.host === host && (origin.protocol==="https:" || (origin.protocol==="http:" && ["localhost","127.0.0.1"].includes(origin.hostname)));
  } catch { return false; }
}
export const loginKey=(req: NextRequest)=>createHmac("sha256",secret()).update("attempt:"+((req.headers.get("x-vercel-forwarded-for")||req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim())+":"+Math.floor(Date.now()/600000)).digest("hex");
