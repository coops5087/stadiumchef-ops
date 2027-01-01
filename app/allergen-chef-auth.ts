import "server-only";
import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";

export const CHEF_DEMO_COOKIE="stadium_allergen_chef_demo";
export const CHEF_DEMO_AGE=12*60*60;
function key():Buffer|null{
 try{const k=JSON.parse(process.env.MAINTENANCE_MANAGER_AUTH||"").signingKey;return typeof k==="string"&&/^[\w-]{43}$/.test(k)?Buffer.from(k,"base64url"):null;}catch{return null;}
}
const sign=(value:string,k:Buffer)=>createHmac("sha256",k).update("allergen-chef-demo-session:"+value).digest("base64url");
export function newChefDemoSession(now=Date.now()){
 const k=key();if(!k)throw Error("Chef demo authentication unavailable");
 const payload=Math.floor(now/1000+CHEF_DEMO_AGE)+"."+randomBytes(16).toString("base64url");
 return payload+"."+sign(payload,k);
}
export function validChefDemoSession(value:unknown,now=Date.now()){
 const k=key();if(!k||typeof value!=="string"||value.length>110)return false;
 const [exp,nonce,sig,...extra]=value.split(".");
 if(extra.length||!/^\d{10}$/.test(exp)||! /^[\w-]{22}$/.test(nonce||"")||! /^[\w-]{43}$/.test(sig||""))return false;
 const seconds=Math.floor(now/1000),expiry=Number(exp);
 return expiry>seconds&&expiry<=seconds+CHEF_DEMO_AGE&&timingSafeEqual(Buffer.from(sig),Buffer.from(sign(exp+"."+nonce,k)));
}
