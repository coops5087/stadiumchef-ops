import "server-only";
import {get,put} from "@vercel/blob";
import {getFoodSafetyDocument,XLSX_MIME} from "./food-safety-documents";
const MAX_BYTES=4_000_000;
function path(id:string,format:"pdf"|"xlsx"){return "food-safety/"+id+"."+format}
export async function getFoodSafetyFile(id:string,format:"pdf"|"xlsx"){
  const d=getFoodSafetyDocument(id);
  if(!d||(format==="xlsx"&&d.format!=="xlsx"))return null;
  return get(path(id,format),{access:"private",useCache:false});
}
async function valid(file:File,format:"pdf"|"xlsx"){
  if(!file.size||file.size>MAX_BYTES)return false;
  const h=new Uint8Array(await file.slice(0,5).arrayBuffer());
  return format==="pdf"?new TextDecoder().decode(h)==="%PDF-":h[0]===0x50&&h[1]===0x4b&&h[2]===3&&h[3]===4;
}
export async function saveFoodSafetyFile(id:string,original:File,preview:File|null){
  const d=getFoodSafetyDocument(id);
  if(!d||!await valid(original,d.format))throw new Error("Select the correct original document (under 4 MB).");
  if(d.format==="xlsx"&&(!preview||!await valid(preview,"pdf")))throw new Error("Select a PDF preview of the appropriate worksheet.");
  if(original.size+(preview?.size||0)>MAX_BYTES)throw new Error("Files are too large.");
  const common={access:"private" as const,allowOverwrite:true,cacheControlMaxAge:60};
  if(d.format==="xlsx"&&preview)await put(path(id,"pdf"),preview,{...common,contentType:"application/pdf"});
  await put(path(id,d.format),original,{...common,contentType:d.format==="xlsx"?XLSX_MIME:"application/pdf"});
}
