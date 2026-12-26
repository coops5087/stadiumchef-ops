import { NextRequest, NextResponse } from "next/server";
import { authorize, body, fail, Invalid, json, privateHeaders } from "../../cost-a-menu/_server/shared-http";
import { loadPrices, savePrices } from "../../cost-a-menu/_server/shared-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:NextRequest){
  const denied=authorize(req);if(denied)return denied;
  try{
    const stored=await loadPrices();
    if(!stored)return json({error:"No shared price list saved."},404);
    if(stored.statusCode!==200)throw new Error("Storage unavailable.");
    return new NextResponse(stored.stream,{headers:{...privateHeaders,"Content-Type":"application/json; charset=utf-8"}});
  }catch(e){return fail(e);}
}
export async function PUT(req:NextRequest){
  const denied=authorize(req,true,true);if(denied)return denied;
  try{
    const {raw,value}=await body(req,4_000_000);
    if(value===null||typeof value!=="object"||Array.isArray(value))throw new Invalid("The price list must be a JSON object.");
    await savePrices(raw);
    return json({ok:true});
  }catch(e){return fail(e);}
}
