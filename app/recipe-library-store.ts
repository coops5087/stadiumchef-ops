import "server-only";
import {get,put,BlobNotFoundError} from "@vercel/blob";
import {CATEGORIES,SAMPLE_SIZES,type Recipe} from "./suites/recipe-library/model";
const path="suites-recipe-library/protected-test-v1.json";
const counts:Record<string,number>={Condiments:35,"Hot Food":11,"Cold Food":2,Desserts:1};
const str=(x:unknown,max=2000):x is string=>typeof x==="string"&&x.length<=max;
export function validateRecipes(value:unknown):Recipe[]|null{
 if(!Array.isArray(value)||value.length!==49)return null;
 const names=new Set<string>();const totals:Record<string,number>={};
 const clean:Recipe[]=[];
 for(const r of value){
  if(!r||typeof r!=="object"||!CATEGORIES.includes(r.category)||!str(r.name,150)||!r.name||names.has(r.name))return null;
  if(!Array.isArray(r.u)||r.u.length<1||r.u.length>3||!r.u.every((u:unknown)=>str(u,80))||!r.u.includes(r.d)||!str(r.b,1000)||!str(r.n,5000)||!str(r.m,10000))return null;
  if(!Array.isArray(r.r)||!r.r.length||r.r.length>80||!r.r.every((row:unknown)=>Array.isArray(row)&&row.length===2&&row.every(s=>str(s,300))))return null;
  if(!Array.isArray(r.h)||r.h.length!==r.r.length||!r.h.every((s:unknown)=>str(s,300)))return null;
  if(!r.samples||typeof r.samples!=="object"||!SAMPLE_SIZES.every(k=>Array.isArray(r.samples[k])&&r.samples[k].length===r.r.length&&r.samples[k].every((s:unknown)=>str(s,300))))return null;
  names.add(r.name);totals[r.category]=(totals[r.category]||0)+1;
  clean.push({category:r.category,name:r.name,u:r.u,d:r.d,b:r.b,n:r.n,r:r.r,h:r.h,m:r.m,samples:Object.fromEntries(SAMPLE_SIZES.map(k=>[k,r.samples[k]]))});
 }
 if(CATEGORIES.some(c=>totals[c]!==counts[c]))return null;
 return clean;
}
export async function readRecipeLibrary(){
 try{
  const result=await get(path,{access:"private",useCache:false});
  if(!result)return null;
  if(result.statusCode!==200)throw Error("Recipe library unavailable");
  const data=validateRecipes(await new Response(result.stream).json());
  if(!data)throw Error("Invalid stored recipe library");
  return data;
 }catch(error){if(error instanceof BlobNotFoundError)return null;throw error;}
}
export async function seedRecipeLibrary(data:Recipe[]){
 await put(path,JSON.stringify(data),{access:"private",contentType:"application/json",allowOverwrite:false,addRandomSuffix:false,cacheControlMaxAge:60});
}
