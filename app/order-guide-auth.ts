import "server-only";
import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";

export const ORDER_AUTH_COOKIE="stadium_suites_order_guide";
export const ORDER_AUTH_AGE=12*60*60;
function key():Buffer|null{
  try{const value=JSON.parse(process.env.MAINTENANCE_MANAGER_AUTH||"").signingKey;
    return typeof value==="string"&&/^[\w-]{43}$/.test(value)?Buffer.from(value,"base64url"):null;
  }catch{return null;}
}
function signature(payload:string,k:Buffer){return createHmac("sha256",k).update("suites-order-guide-session:"+payload).digest("base64url");}
export function createOrderSession(now=Date.now()){
 const k=key();if(!k)throw Error("Suites Order Guide access unavailable");
 const payload=Math.floor(now/1000+ORDER_AUTH_AGE)+"."+randomBytes(16).toString("base64url");
 return payload+"."+signature(payload,k);
}
export function validOrderSession(value:unknown,now=Date.now()){
 const k=key();if(!k||typeof value!=="string"||value.length>110)return false;
 const [expiry,nonce,sig,...extra]=value.split(".");
 if(extra.length||!/^\d{10}$/.test(expiry)||! /^[\w-]{22}$/.test(nonce||"")||! /^[\w-]{43}$/.test(sig||""))return false;
 const seconds=Math.floor(now/1000),exp=Number(expiry);
 return exp>seconds&&exp<=seconds+ORDER_AUTH_AGE&&timingSafeEqual(Buffer.from(sig),Buffer.from(signature(expiry+"."+nonce,k)));
}
