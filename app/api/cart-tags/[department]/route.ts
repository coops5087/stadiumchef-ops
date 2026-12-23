import { NextRequest } from "next/server";
import { getCartDepartment } from "../../../cart-tag-types";
import { getCartTag } from "../../../cart-tag-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest,{params}:{params:Promise<{department:string}>}){
  const {department}=await params,d=getCartDepartment(department);
  if(!d)return new Response("Cart tag not found.",{status:404});
  try{const file=await getCartTag(department);
    if(!file||file.statusCode!==200)return new Response("Cart tag not yet available.",{status:404});
    const download=request.nextUrl.searchParams.get("download")==="1";
    return new Response(file.stream,{headers:{
      "Content-Type":"application/pdf",
      "Content-Disposition":(download?"attachment":"inline")+'; filename="'+d.name+' Cart Tag.pdf"',
      "Content-Length":String(file.blob.size),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"
    }});
  }catch{return new Response("Cart tag temporarily unavailable.",{status:503})}
}
