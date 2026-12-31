import "server-only";
import {get,put,BlobNotFoundError} from "@vercel/blob";
import {createHash} from "node:crypto";
import type {Guide} from "./suites/order-guide/model";
const path="suites-order-guide/protected-reference-v1.json";
const digest="6399662907c35ab8db674e9ce2982f24336e64e9a6bfe9bd64c60615f4d23186";
export function validateGuide(raw:string):Guide|null{
 if(raw.length>500000||createHash("sha256").update(raw).digest("hex")!==digest)return null;
 try{const data=JSON.parse(raw);if(data.items?.length!==66||data.packs?.length!==287)return null;return data as Guide;}catch{return null;}
}
export async function readOrderGuide(){
 try{const result=await get(path,{access:"private",useCache:false});if(!result)return null;
 if(result.statusCode!==200)throw Error("Guide unavailable");
 const data=validateGuide(await new Response(result.stream).text());if(!data)throw Error("Invalid guide");return data;
 }catch(e){if(e instanceof BlobNotFoundError)return null;throw e;}
}
export async function seedOrderGuide(raw:string){await put(path,raw,{access:"private",contentType:"application/json",allowOverwrite:false,addRandomSuffix:false,cacheControlMaxAge:60});}
