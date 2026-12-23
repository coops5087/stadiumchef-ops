import "server-only";
import { get,put } from "@vercel/blob";
import { getCartDepartment } from "./cart-tag-types";
export async function saveCartTag(file:File,id:string){
  if(!getCartDepartment(id))throw new Error("Choose a department.");
  if(!file.size||file.size>4_000_000||new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=="%PDF-")throw new Error("Choose a valid PDF under 4 MB.");
  await put("cart-tags/"+id+".pdf",file,{access:"private",contentType:"application/pdf",allowOverwrite:true,cacheControlMaxAge:60});
}
export async function getCartTag(id:string){return get("cart-tags/"+id+".pdf",{access:"private",useCache:false})}
