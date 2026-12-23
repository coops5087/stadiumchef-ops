import "server-only";
import { get, put, del, BlobPreconditionFailedError } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { mode } from "./auth";

export const EMPTY = { asOf:{weekly:"",mog:""}, rows:[] as unknown[][] };
export class Conflict extends Error {}
function path(key: string) {
  const env=mode(); if (!env) throw new Error("Costing storage not configured");
  return "costing-v1/" + (env==="preview"?"isolated-2026-12-23-test":"production") + "/" + key;
}
const options = { access:"private" as const, useCache:false };
export async function read<T>(key:string, fallback:T):Promise<{data:T,etag:string|null}> {
  const r=await get(path(key),options);
  if (!r) return {data:fallback,etag:null};
  if(r.statusCode!==200)throw new Error("Store unavailable");
  return {data:await new Response(r.stream).json() as T,etag:r.blob.etag};
}
export async function write(key:string,data:unknown,etag:string|null) {
  try{
    return await put(path(key),JSON.stringify(data),{access:"private",contentType:"application/json",addRandomSuffix:false,cacheControlMaxAge:60,...(key.startsWith("attempts/")?{ttlDays:1}:{}),...(etag?{ifMatch:etag,allowOverwrite:true}:{allowOverwrite:false})});
  }catch(e){if(e instanceof BlobPreconditionFailedError || (e instanceof Error && /already exists|precondition/i.test(e.message)))throw new Conflict("Another update was saved. Refresh and try again.");throw e;}
}
export async function limitLogin(key:string,maximum=8) {
  const file="attempts/"+key+".json";
  for(let i=0;i<3;i++){
    const v=await read(file,{count:0});
    if(v.data.count>=maximum)return false;
    try{await write(file,{count:v.data.count+1},v.etag);return true;}catch(e){if(!(e instanceof Conflict))throw e;}
  }
  return false;
}
export async function getPrices(){return read("prices.json",EMPTY)}
type Recipes = {version:string,items:Record<string,any>};
export async function getRecipes(){return read<Recipes>("recipes.json",{version:"",items:{}})}
export async function saveRecipes(data:Recipes,etag:string|null){
  const fresh={version:randomUUID(),items:data.items};
  if(Buffer.byteLength(JSON.stringify(fresh))>3_000_000)throw new Error("Saved item limit reached");
  await write("recipes.json",fresh,etag);
  return fresh;
}
function stagePath(id:string,kind:string,index:number) {return path("staging/"+id+"/"+kind+"/"+index+".xlsxpart")}
export async function stage(id:string,kind:string,index:number,bytes:Uint8Array){
  await put(stagePath(id,kind,index),Buffer.from(bytes),{access:"private",addRandomSuffix:false,allowOverwrite:true,contentType:"application/octet-stream",cacheControlMaxAge:60,ttlDays:1});
}
export async function loadBook(id:string,kind:string,count:number){
  const parts:Buffer[]=[];
  for(let i=0;i<count;i++){
    const x=await get(stagePath(id,kind,i),options);if(!x||x.statusCode!==200||x.blob.size>2_000_000)throw new Error("Missing workbook chunk; upload both files again.");
    parts.push(Buffer.from(await new Response(x.stream).arrayBuffer()));
  }
  return Buffer.concat(parts);
}
export async function cleanStage(id:string,w:number,m:number){
  const paths=[...Array.from({length:w},(_,i)=>stagePath(id,"weekly",i)),...Array.from({length:m},(_,i)=>stagePath(id,"mog",i))];
  await del(paths);
}
