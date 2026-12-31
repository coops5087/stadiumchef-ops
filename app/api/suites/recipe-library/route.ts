import {NextRequest,NextResponse} from "next/server";
import {RECIPE_AUTH_COOKIE,validRecipeSession} from "../../../recipe-library-auth";
import {sameOrigin} from "../../../one-sheet-auth";
import {readRecipeLibrary,seedRecipeLibrary,validateRecipes} from "../../../recipe-library-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function POST(request:NextRequest){
 if(!validRecipeSession(request.cookies.get(RECIPE_AUTH_COOKIE)?.value))return reply({error:"Unlock Recipe Library first."},401);
 if(!sameOrigin(request)||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Open Recipe Library directly in StadiumOps."},403);
 if(Number(request.headers.get("content-length")||0)>350000)return reply({error:"Import too large."},413);
 let recipes;
 try{const raw=await request.text();if(raw.length>350000)return reply({error:"Import too large."},413);recipes=validateRecipes(JSON.parse(raw));}catch{return reply({error:"Invalid recipe import."},400);}
 if(!recipes)return reply({error:"Expected the complete, validated 49-recipe test library."},400);
 try{
  if(await readRecipeLibrary())return reply({error:"The test library is already installed."},409);
  await seedRecipeLibrary(recipes);
  return reply({ok:true,recipes:recipes.length});
 }catch{return reply({error:"Could not save the library. Please retry."},503);}
}
