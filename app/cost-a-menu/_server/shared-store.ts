import "server-only";
import { get, put, del, list } from "@vercel/blob";
import { createHash } from "node:crypto";
import { mode } from "./auth";
export const ASSET_SHA="9c7f061eaff3b4a317eb69bc0691e77e3a7c71909004a90f794b5bc41d5cdd19";
export const ASSET_KEY="costing-v2/assets/"+ASSET_SHA+".html";
const privateRead={access:"private" as const,useCache:false};
export async function asset(){return get(ASSET_KEY,privateRead);}
function prefix() {
  const env=mode(); if(!env)throw new Error("Storage not configured");
  return "costing-v2/"+(env==="production"?"production":"preview")+"/";
}
function recipeKey(name:string) {return prefix()+"recipes/"+createHash("sha256").update(name,"utf8").digest("hex")+".json";}
export type RecipeRow={name:string,json:string};
const writeOptions={access:"private" as const,contentType:"application/json",addRandomSuffix:false,allowOverwrite:true,cacheControlMaxAge:60};
export async function saveRecipe(row:RecipeRow) { await put(recipeKey(row.name),JSON.stringify(row),writeOptions); }
export async function deleteRecipe(name:string) { await del(recipeKey(name)); }
export async function loadRecipes() {
  const all:RecipeRow[]=[]; let cursor:string|undefined;
  do {
    const page=await list({prefix:prefix()+"recipes/",limit:1000,...(cursor?{cursor}:{})});
    for(let i=0;i<page.blobs.length;i+=12){
      const rows=await Promise.all(page.blobs.slice(i,i+12).map(async b=>{
        const r=await get(b.pathname,privateRead);
        if(!r)return null;
        if(r.statusCode!==200)throw new Error("Recipe unavailable");
        return await new Response(r.stream).json() as RecipeRow;
      }));
      for(const row of rows)if(row)all.push(row);
    }
    cursor=page.hasMore?page.cursor:undefined;
  } while(cursor);
  return all.sort((a,b)=>a.name.localeCompare(b.name));
}
export async function loadPrices(){return get(prefix()+"prices.json",privateRead);}
export async function savePrices(raw:string){await put(prefix()+"prices.json",raw,writeOptions);}
