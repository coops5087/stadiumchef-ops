import "server-only";
import {createHmac,randomUUID,timingSafeEqual} from "node:crypto";
import {put,BlobPreconditionFailedError} from "@vercel/blob";
import {destination} from "../hub-auth";
import {validEventDate} from "../staffing-grid-types";
import {matchBuildItem,type BuildDraft,type BuildEvent,type BuildItem,type BuildReceipt,type parseBuildCommand} from "./build-command";
type Command=NonNullable<ReturnType<typeof parseBuildCommand>>;
const idValid=(x:unknown):x is string=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const nonnegative=(x:unknown):number|null=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0?x:null;
const quantityValid=(x:unknown):x is number=>typeof x==="number"&&Number.isInteger(x)&&x>=1&&x<=99999;
export class BuildActionError extends Error{constructor(message:string,readonly status=400,readonly uncertain=false){super(message);}}
async function chefRequest(action:"state"|"ready",body?:{id:string;eventId:string;quantity:number}){
 const link=destination("food-chef");
 if(!link)throw new BuildActionError("Chef Controls is unavailable. No alert was sent.",503);
 const url=new URL(link),key=url.pathname.split("/")[2];
 // Use only the configured Chef Controls role and fixed endpoints. Never expose its key to the browser.
 return fetch(new URL("/api/"+action,url.origin),{method:body?"POST":"GET",headers:{"X-Ready-Key":key,...(body?{Origin:url.origin,"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(body?75000:12000)});
}
async function chefState():Promise<{event:BuildEvent|null;menu:BuildItem[]}>{
 try{
  const res=await chefRequest("state");if(!res.ok)throw Error("State unavailable");
  const data=await res.json(),e=data.event;
  if(!Array.isArray(data.menu)||data.menu.length>200)throw Error("Invalid menu");
  if(e!==null&&(!e||!idValid(e.id)||typeof e.name!=="string"||!e.name||!validEventDate(e.date)||e.closedAt))throw Error("Invalid event");
  const menu:BuildItem[]=data.menu.map((x:any)=>{
   if(!x||!idValid(x.id)||typeof x.name!=="string"||!x.name||x.name.length>150||!(x.readyAt===null||typeof x.readyAt==="string")||!(x.quantity===null||quantityValid(x.quantity)))throw Error("Invalid menu");
   return {id:x.id,name:x.name,readyAt:x.readyAt,quantity:x.quantity};
  });
  if(new Set(menu.map(x=>x.id)).size!==menu.length)throw Error("Invalid menu");
  return {event:e?{id:e.id,name:e.name,date:e.date}:null,menu};
 }catch{throw new BuildActionError("Unable to verify Game Day Builds. No alert was sent. Try again or open Chef Controls.",503);}
}
const sign=(payload:string,session:string)=>createHmac("sha256",session).update("stadiumops:build-alert:v1:"+payload).digest("base64url");
function buildTicket(eventId:string,session:string){
 const id=randomUUID(),expires=Date.now()+10*60*1000;
 const payload=Buffer.from(JSON.stringify({id,eventId,expires})).toString("base64url");
 return {id,ticket:payload+"."+sign(payload,session)};
}
function verifyTicket(ticket:unknown,session:string){
 if(typeof ticket!=="string"||ticket.length>1000)throw new BuildActionError("Prepare a new alert before sending.");
 const [payload,sig,...rest]=ticket.split(".");
 if(rest.length||!payload||!/^[A-Za-z0-9_-]{43}$/.test(sig||"")||!timingSafeEqual(Buffer.from(sig),Buffer.from(sign(payload,session))))throw new BuildActionError("This alert draft is invalid. Prepare a new alert.",403);
 let record;try{record=JSON.parse(Buffer.from(payload,"base64url").toString());}catch{throw new BuildActionError("Invalid alert draft.");}
 if(!record||!idValid(record.id)||!idValid(record.eventId)||!Number.isSafeInteger(record.expires)||record.expires<=Date.now()||record.expires>Date.now()+10*60*1000)throw new BuildActionError("This alert draft expired. Prepare a new alert.",409);
 return record as {id:string;eventId:string;expires:number};
}
export async function prepareBuildAlert(command:Command,session:string):Promise<BuildDraft|null>{
 const {event,menu}=await chefState();if(!event)return null;
 return {...buildTicket(event.id,session),event,menu,itemId:matchBuildItem(command.itemText,menu),quantity:command.quantity};
}
export async function sendBuildAlert(input:unknown,session:string):Promise<{kind:"sent";receipt:BuildReceipt}|{kind:"already-ready";message:string}>{
 const b=input as {ticket?:unknown;itemId?:unknown;quantity?:unknown;confirm?:unknown};
 if(!b||b.confirm!==true||!idValid(b.itemId)||!quantityValid(b.quantity))throw new BuildActionError("Choose one menu item, enter a whole-number quantity and confirm.");
 const ticket=verifyTicket(b.ticket,session);
 const {event,menu}=await chefState();
 if(!event||event.id!==ticket.eventId)throw new BuildActionError("The event closed or changed. Prepare a new alert for the current event. No alert was sent.",409);
 const item=menu.find(i=>i.id===b.itemId);
 if(!item)throw new BuildActionError("This item is not on the current event menu. Prepare a new alert.",409);
 if(item.readyAt)return {kind:"already-ready",message:item.name+" is already marked ready. No new alert was sent. Clear the item in Chef Controls before a new batch."};
 // One durable, private claim per confirmation. An old draft cannot send a second batch
 // after the chef clears the item. No retries on a potentially committed upstream request.
 try{
  await put("stadiumops-assistant/build-confirmations/"+ticket.id+".json",JSON.stringify({eventId:event.id,itemId:item.id,quantity:b.quantity,confirmedAt:new Date().toISOString()}),{access:"private",contentType:"application/json",allowOverwrite:false,cacheControlMaxAge:60});
 }catch(e){
  if(e instanceof BlobPreconditionFailedError||(e instanceof Error&&/already exists/i.test(e.message)))throw new BuildActionError("This confirmation was already attempted. Check Game Day Builds before preparing another alert.",409,true);
  throw new BuildActionError("Unable to reserve this confirmation. No alert was sent.",503);
 }
 try{
  const res=await chefRequest("ready",{id:item.id,eventId:event.id,quantity:b.quantity});
  if(res.status===400||res.status===409||res.status===403||res.status===401)throw new BuildActionError("Chef Controls rejected the alert. The event or item may have changed. Open Game Day Builds and prepare a new alert.",409);
  if(!res.ok)throw Error("Unconfirmed");
  const data=await res.json();
  if(data?.alreadyReady===true)return {kind:"already-ready",message:item.name+" was already marked ready. No duplicate alert was sent."};
  if(data?.alreadyReady!==false)throw Error("Unconfirmed");
  const d=data.delivery;
  const receipt:BuildReceipt={event,item,quantity:b.quantity,delivery:{registered:nonnegative(d?.registered),accepted:nonnegative(d?.accepted),failed:nonnegative(d?.failed),expired:nonnegative(d?.expired)}};
  return {kind:"sent",receipt};
 }catch(e){
  if(e instanceof BuildActionError)throw e;
  throw new BuildActionError("The alert result could not be verified. Check Game Day Builds or Chef Controls before sending again. Do not resend blindly.",503,true);
 }
}
