import "server-only";
import {createHmac,randomBytes,scrypt,timingSafeEqual} from "node:crypto";
import {put,BlobPreconditionFailedError} from "@vercel/blob";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";

export const MAINTENANCE_AUTH_COOKIE="stadium_maintenance_manager";
export const MAINTENANCE_AUTH_AGE=12*60*60;
const windowMs=15*60*1000;
const limiterPath="maintenance-requests/manager-auth-throttle.json";
const access={access:"private" as const};
type Config={salt:string;hash:string;signingKey:string};
function config():Config|null {
  try {
    const data=JSON.parse(process.env.MAINTENANCE_MANAGER_AUTH||"");
    if(!/^[\w-]{22}$/.test(data.salt)||! /^[\w-]{86}$/.test(data.hash)||! /^[\w-]{43}$/.test(data.signingKey))return null;
    return data as Config;
  }catch{return null;}
}
export function maintenanceAuthConfigured(){return config()!==null;}
function equal(a:Buffer,b:Buffer){return a.length===b.length&&timingSafeEqual(a,b);}
function sign(payload:string,key:string){return createHmac("sha256",Buffer.from(key,"base64url")).update("maintenance-manager-session:"+payload).digest("base64url");}
export async function verifyMaintenancePin(pin:unknown){
  const c=config();
  if(!c||typeof pin!=="string"||!/^\d{4}$/.test(pin))return false;
  const expected=Buffer.from(c.hash,"base64url");
  const actual=await new Promise<Buffer>((resolve,reject)=>scrypt(pin,Buffer.from(c.salt,"base64url"),64,(err,key)=>err?reject(err):resolve(key)));
  return equal(expected,actual);
}
export function newMaintenanceSession(now=Date.now()){
  const c=config();if(!c)throw new Error("Maintenance authentication unavailable");
  const payload=Math.floor(now/1000+MAINTENANCE_AUTH_AGE)+"."+randomBytes(16).toString("base64url");
  return payload+"."+sign(payload,c.signingKey);
}
export function validMaintenanceSession(value:unknown,now=Date.now()){
  const c=config();
  if(!c||typeof value!=="string"||value.length>110)return false;
  const [expiry,nonce,signature,...rest]=value.split(".");
  if(rest.length||!/^\d{10}$/.test(expiry)||! /^[\w-]{22}$/.test(nonce||"")||! /^[\w-]{43}$/.test(signature||""))return false;
  const exp=Number(expiry),seconds=Math.floor(now/1000);
  return exp>seconds&&exp<=seconds+MAINTENANCE_AUTH_AGE&&equal(Buffer.from(signature),Buffer.from(sign(expiry+"."+nonce,c.signingKey)));
}

// A durable 15-minute throttle protects the shared PIN across serverless instances.
// Reserve before hashing so concurrent guesses cannot bypass the limit. Successful
// authentications release their reservation; unsuccessful ones consume the slot.
type Slot={window:number;total:number;ips:Record<string,number>};
type Reservation={window:number;key:string};
function ipKey(ip:string){
  const c=config();if(!c)throw new Error("Maintenance authentication unavailable");
  return createHmac("sha256",Buffer.from(c.signingKey,"base64url")).update("maintenance-login:"+ip.slice(0,160)).digest("hex");
}
async function changeThrottle<T>(work:(slot:Slot)=>{value:T;write:boolean},at=Date.now()):Promise<T>{
  const window=Math.floor(at/windowMs);
  for(let attempt=0;attempt<8;attempt++){
    let creating=false;
    try{
      const blob=await readBackupBlobForWrite(limiterPath);
      let slot:Slot={window,total:0,ips:{}};
      if(blob){
        const saved=blob.data;
        if(!Number.isInteger(saved.window)||!Number.isInteger(saved.total)||!saved.ips||typeof saved.ips!=="object"||Array.isArray(saved.ips))throw new Error("Invalid PIN attempt ledger");
        if(saved.window===window)slot=saved as Slot;
      }
      const {value,write}=work(slot);
      if(!write)return value;
      creating=!blob;
      await put(limiterPath,JSON.stringify(slot),{...access,contentType:"application/json",cacheControlMaxAge:60,
        ...(blob?{ifMatch:blob.etag,allowOverwrite:true}:{allowOverwrite:false})});
      return value;
    }catch(error){
      if(error instanceof BlobPreconditionFailedError||(creating&&error instanceof Error&&/already exists/i.test(error.message))){
        await pauseBackupRetry(attempt);continue;
      }
      throw error;
    }
  }
  throw new Error("PIN attempt ledger busy");
}
export async function reserveMaintenanceAttempt(ip:string,now=Date.now()):Promise<Reservation|null>{
  const key=ipKey(ip);
  return changeThrottle<Reservation|null>(slot=>{
    const tries=slot.ips[key]||0;
    if(tries>=8||slot.total>=80)return {value:null,write:false};
    slot.ips[key]=tries+1;slot.total++;return {value:{window:slot.window,key},write:true};
  },now);
}
export async function releaseMaintenanceAttempt(reservation:Reservation,now=Date.now()){
  return changeThrottle<void>(slot=>{
    const tries=slot.ips[reservation.key]||0;
    if(slot.window!==reservation.window||tries<=0)return {value:undefined,write:false};
    if(tries===1)delete slot.ips[reservation.key];else slot.ips[reservation.key]=tries-1;
    slot.total=Math.max(0,slot.total-1);return {value:undefined,write:true};
  },now);
}

