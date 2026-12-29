import "server-only";
import webpush from "web-push";
import {get,put,BlobPreconditionFailedError} from "@vercel/blob";
import {BackupError} from "./backup-product-model";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {BACKUP_PATH,type BackupRequest} from "./backup-product-types";

type Subscription={endpoint:string;keys:{p256dh:string;auth:string}};
const subscriptionPath="concessions-backup-product-requests/subscriptions.json";
const access={access:"private" as const};
const subject="https://stadiumops-app.vercel.app/";
const maxSubscribers=500;
export function pushKeys(){
  try {
    const keys=JSON.parse(process.env.BACKUP_REQUEST_VAPID_KEYS||"");
    if(typeof keys.publicKey!=="string"||! /^[A-Za-z0-9_-]{87}$/.test(keys.publicKey)||typeof keys.privateKey!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(keys.privateKey)) return null;
    return {subject,publicKey:keys.publicKey as string,privateKey:keys.privateKey as string};
  } catch {return null;}
}
export function validPushEndpoint(value:unknown):value is string {
  if(typeof value!=="string"||value.length>1500) return false;
  try {
    const url=new URL(value);
    return url.protocol==="https:"&&!url.port&&!url.username&&!url.password&&!url.hash&&url.pathname.length>1&&(
      url.hostname==="fcm.googleapis.com"||url.hostname==="updates.push.services.mozilla.com"||
      url.hostname==="web.push.apple.com"||url.hostname.endsWith(".web.push.apple.com")||
      url.hostname.endsWith(".notify.windows.com"));
  } catch {return false;}
}
function validSubscription(value:unknown):value is Subscription{
  if(!value||typeof value!=="object")return false;
  const s=value as Subscription;
  return validPushEndpoint(s.endpoint)&&typeof s.keys?.p256dh==="string"&&/^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh)&&
    Buffer.from(s.keys.p256dh,"base64url")[0]===4&&typeof s.keys.auth==="string"&&/^[A-Za-z0-9_-]{22}$/.test(s.keys.auth);
}
export function cleanSubscription(body:unknown):Subscription {
  if(!validSubscription(body))throw new BackupError("Invalid notification subscription.");
  return {endpoint:body.endpoint,keys:{p256dh:body.keys.p256dh,auth:body.keys.auth}};
}
async function readSubscriptions(forWrite=false){
  const version=forWrite?await readBackupBlobForWrite(subscriptionPath):null;
  const result=forWrite?null:await get(subscriptionPath,{...access,useCache:false});
  if(!version&&!result)return {items:[] as Subscription[],etag:""};
  if(result&&result.statusCode!==200)throw new Error("Cannot read notification subscriptions");
  const data=version?version.data:await new Response(result!.stream).json();
  if(!Array.isArray(data.items)||!data.items.every(validSubscription))throw new Error("Invalid notification subscription store");
  return {items:data.items as Subscription[],etag:version?.etag??result!.blob.etag};
}
async function updateSubscriptions(transform:(items:Subscription[])=>Subscription[]) {
  for(let attempt=0;attempt<10;attempt++){
    let creating=false;
    try{
      const old=await readSubscriptions(true),items=transform(old.items);
      if(items===old.items)return;
      creating=!old.etag;
      await put(subscriptionPath,JSON.stringify({items}),{...access,contentType:"application/json",cacheControlMaxAge:60,
        ...(old.etag?{ifMatch:old.etag,allowOverwrite:true}:{allowOverwrite:false})});
      return;
    }catch(error){
      if(error instanceof BlobPreconditionFailedError||(creating&&error instanceof Error&&/already exists/i.test(error.message))){
        await pauseBackupRetry(attempt);continue;
      }
      throw error;
    }
  }
  throw new BackupError("Notification registration is busy. Try again.",409);
}
export async function enableBackupPush(subscription:Subscription){
  if(!pushKeys())throw new BackupError("Notification setup is temporarily unavailable.",503);
  return updateSubscriptions(items=>{
    const old=items.find(s=>s.endpoint===subscription.endpoint);
    if(old?.keys.auth===subscription.keys.auth&&old.keys.p256dh===subscription.keys.p256dh)return items;
    if(!old&&items.length>=maxSubscribers)throw new BackupError("The notification device limit has been reached.",429);
    return [...items.filter(s=>s.endpoint!==subscription.endpoint),subscription];
  });
}
export async function disableBackupPush(endpoint:string) {
  return updateSubscriptions(items=>items.some(s=>s.endpoint===endpoint)?items.filter(s=>s.endpoint!==endpoint):items);
}
export function backupNotification(record:BackupRequest){
  const title=record.status==="requested"?"Backup Product Requested":record.status==="pushing"?"Backup Product On the Way":"Backup Product Delivered";
  return {title,body:record.quantity+" "+record.unit.toLowerCase()+" · "+record.product+" → "+record.location,
    tag:"backup-"+record.id+"-"+record.status,url:BACKUP_PATH+(record.eventId?"?event="+record.eventId:"?date="+record.date)+"&stage="+record.status+"&request="+record.id};
}
export async function notifyBackupRequest(record:BackupRequest){
  const vapidDetails=pushKeys();
  if(!vapidDetails)return;
  try {
    const {items}=await readSubscriptions();
    const gone=new Set<string>(),payload=JSON.stringify(backupNotification(record));
    // Small bounded batches avoid opening hundreds of sockets at once.
    for(let i=0;i<items.length;i+=30){
      await Promise.all(items.slice(i,i+30).map(async subscription=>{
        try {await webpush.sendNotification(subscription,payload,{vapidDetails,TTL:180,urgency:"high",timeout:3000});}
        catch(error){
          const status=(error as {statusCode?:number})?.statusCode;
          if(status===404||status===410)gone.add(subscription.endpoint);
          else console.warn("Backup push delivery failed",status||"network");
        }
      }));
    }
    if(gone.size)await updateSubscriptions(current=>current.some(s=>gone.has(s.endpoint))?current.filter(s=>!gone.has(s.endpoint)):current);
  }catch(error){console.warn("Backup notification fanout unavailable",error instanceof Error?error.name:"Unknown error");}
}
