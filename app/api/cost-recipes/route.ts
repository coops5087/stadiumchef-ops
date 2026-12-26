import { NextRequest } from "next/server";
import { authorize, body, fail, Invalid, json } from "../../cost-a-menu/_server/shared-http";
import { loadRecipes, saveRecipe, deleteRecipe } from "../../cost-a-menu/_server/shared-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
function nameOf(value:any):string {
  if(typeof value?.name!=="string"||!value.name.trim()||Buffer.byteLength(value.name)>1024)throw new Invalid("A valid recipe name is required.");
  return value.name;
}
export async function GET(req:NextRequest){
  const denied=authorize(req);if(denied)return denied;
  try{return json(await loadRecipes());}catch(e){return fail(e);}
}
export async function PUT(req:NextRequest){
  const denied=authorize(req,true);if(denied)return denied;
  try{
    const {value}=await body(req,400_000);
    const name=nameOf(value);
    if(typeof value.json!=="string"||Buffer.byteLength(value.json)>65_536)throw new Invalid("Recipe data must be text up to 64 KB.");
    await saveRecipe({name,json:value.json});
    return json({ok:true});
  }catch(e){return fail(e);}
}
export async function DELETE(req:NextRequest){
  const denied=authorize(req,true);if(denied)return denied;
  try{const {value}=await body(req,8192);await deleteRecipe(nameOf(value));return json({ok:true});}catch(e){return fail(e);}
}
