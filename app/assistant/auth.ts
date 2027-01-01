import "server-only";
import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {maintenanceAuthConfigured} from "../maintenance-auth";
export const AI_COOKIE="stadium_operations_assistant", AI_AGE=8*60*60;
function key(){try{return maintenanceAuthConfigured()?Buffer.from(JSON.parse(process.env.MAINTENANCE_MANAGER_AUTH||"").signingKey,"base64url"):null;}catch{return null;}}
function sign(payload:string,k:Buffer){return createHmac("sha256",k).update("stadium-operations-assistant:v1:"+payload).digest("base64url");}
export function createAssistantSession(now=Date.now()){
 const k=key();if(!k)throw Error("Management access unavailable.");
 const payload=Math.floor(now/1000+AI_AGE)+"."+randomBytes(16).toString("base64url");return payload+"."+sign(payload,k);
}
export function validAssistantSession(value:unknown,now=Date.now()){
 const k=key();if(!k||typeof value!=="string"||value.length>110)return false;
 const [exp,nonce,sig,...extra]=value.split(".");const n=Math.floor(now/1000);
 return !extra.length&&/^\d{10}$/.test(exp)&&/^[\w-]{22}$/.test(nonce||"")&&/^[\w-]{43}$/.test(sig||"")&&Number(exp)>n&&Number(exp)<=n+AI_AGE&&timingSafeEqual(Buffer.from(sig),Buffer.from(sign(exp+"."+nonce,k)));
}
