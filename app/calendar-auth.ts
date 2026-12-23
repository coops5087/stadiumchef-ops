import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { isOwnerSession, OWNER_COOKIE } from "./one-sheet-auth";
import { NextRequest } from "next/server";
export const CAL_COOKIE = "stadium_calendar_access";
export const CAL_AGE = 30*24*60*60;
export const calendarMode = () => process.env.CALENDAR_ACCESS_MODE || "public";
const secret = () => (calendarMode()==="manager"?process.env.HUB_MANAGER_PASSWORD_HASH:process.env.CALENDAR_PASSWORD_HASH)||"";
export const calendarConfigured = () => calendarMode()==="public" || Boolean(secret());
function equals(a:Buffer,b:Buffer){return a.length===b.length&&timingSafeEqual(a,b)}
export async function verifyCalendarPassword(value:unknown){
  if(typeof value!=="string"||value.length<1||value.length>128||!secret())return false;
  const [salt,hash]=secret().split(".");
  try{const expected=Buffer.from(hash,"base64url");if(expected.length!==64)return false;const actual=await new Promise<Buffer>((resolve,reject)=>scrypt(value,Buffer.from(salt,"base64url"),64,(err,key)=>err?reject(err):resolve(key)));return equals(expected,actual);}catch{return false;}
}
function sign(payload:string){return createHmac("sha256",secret()).update("calendar-access:"+payload).digest("base64url")}
export function newCalendarSession(){const payload=Math.floor(Date.now()/1000+CAL_AGE)+"."+randomBytes(16).toString("base64url");return payload+"."+sign(payload);}
export function validCalendarSession(cookie?:string){
  if(!secret()||!cookie)return false;const [exp,nonce,signature,...rest]=cookie.split(".");
  if(rest.length||!/^\d+$/.test(exp)||!/^[-\w]{22}$/.test(nonce||"")||!signature)return false;
  const now=Math.floor(Date.now()/1000);return +exp>now&&+exp<=now+CAL_AGE&&equals(Buffer.from(signature),Buffer.from(sign(exp+"."+nonce)));
}
export function calendarAllowed(calendar?:string, owner?:string){return calendarMode()==="public"||isOwnerSession(owner)||validCalendarSession(calendar);}
export function calendarRequestAllowed(request:NextRequest){return calendarAllowed(request.cookies.get(CAL_COOKIE)?.value,request.cookies.get(OWNER_COOKIE)?.value)}
