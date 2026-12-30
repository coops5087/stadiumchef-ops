import "server-only";
import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {MAINTENANCE_AUTH_AGE,maintenanceAuthConfigured} from "./maintenance-auth";
// Use the existing management credential and shared PIN-attempt throttle, but
// issue a separate signed session. A maintenance session is not a catch session.
export const CATCH_AUTH_COOKIE="stadium_food_catch_manager";
export const CATCH_AUTH_AGE=MAINTENANCE_AUTH_AGE;
function signingKey(){
 if(!maintenanceAuthConfigured())return null;
 try{return Buffer.from(JSON.parse(process.env.MAINTENANCE_MANAGER_AUTH||"").signingKey,"base64url");}catch{return null;}
}
function sign(payload:string,key:Buffer){
 return createHmac("sha256",key).update("food-error-catch-review:"+payload).digest("base64url");
}
export function newCatchSession(now=Date.now()){
 const key=signingKey();if(!key)throw Error("Management access unavailable");
 const payload=Math.floor(now/1000+CATCH_AUTH_AGE)+"."+randomBytes(16).toString("base64url");
 return payload+"."+sign(payload,key);
}
export function validCatchSession(value:unknown,now=Date.now()){
 const key=signingKey();
 if(!key||typeof value!=="string"||value.length>110)return false;
 const [expiry,nonce,signature,...rest]=value.split(".");
 if(rest.length||!/^\d{10}$/.test(expiry)||! /^[\w-]{22}$/.test(nonce||"")||! /^[\w-]{43}$/.test(signature||""))return false;
 const exp=Number(expiry),seconds=Math.floor(now/1000);
 return exp>seconds&&exp<=seconds+CATCH_AUTH_AGE&&timingSafeEqual(Buffer.from(signature),Buffer.from(sign(expiry+"."+nonce,key)));
}
