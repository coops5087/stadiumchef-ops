// Server-only launch configuration. No app credentials or password are sent to
// the dashboard JavaScript; management destinations are resolved after a valid POST.
import "server-only";
import { scrypt, timingSafeEqual } from "node:crypto";
import { links, validateLink, isLinkId, type LinkId } from "./ops-link-config";
export const noCache = {"Cache-Control":"private, no-store, max-age=0","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"};
export function destination(id: string): string | null {
  if(!isLinkId(id))return null;
  try {
    const config:Record<LinkId,string>=JSON.parse(process.env.HUB_APP_LINKS || "{}");
    const url=config[id];
    return typeof url==="string"?validateLink(links[id],url):null;
  }catch{return null;}
}
export function passwordConfigured():boolean {
  const parts=(process.env.HUB_MANAGER_PASSWORD_HASH||"").split(".");
  return parts.length===2&&/^[A-Za-z0-9_-]{22}$/.test(parts[0])&&/^[A-Za-z0-9_-]{86}$/.test(parts[1]);
}
export async function validatePassword(value:unknown):Promise<boolean> {
  if(typeof value!=="string"||value.length<1||value.length>128||!passwordConfigured())return false;
  const [salt,encoded]=process.env.HUB_MANAGER_PASSWORD_HASH!.split(".");
  const expected=Buffer.from(encoded,"base64url");
  try {
    const provided=await new Promise<Buffer>((resolve,reject)=>scrypt(value,Buffer.from(salt,"base64url"),expected.length,(error,key)=>error?reject(error):resolve(key)));
    return provided.length===expected.length&&timingSafeEqual(provided,expected);
  }catch{return false;}
}
