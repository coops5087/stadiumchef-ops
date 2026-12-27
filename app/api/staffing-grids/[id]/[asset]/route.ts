import {staffingGrid,staffingGridFile} from "../../../../staffing-grid-store";
import {gridFileName,validGridId} from "../../../../staffing-grid-types";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(_request:Request,{params}:{params:Promise<{id:string;asset:string}>}){
 const {id,asset}=await params;
 if(!validGridId(id)||!(asset==="pdf"||/^page-[1-9]\d*$/.test(asset)))return new Response("Not found.",{status:404,headers});
 try{
  const record=await staffingGrid(id);
  if(!record)return new Response("Grid not found.",{status:404,headers});
  const result=await staffingGridFile(record,asset);
  if(!result||result.statusCode!==200)return new Response("File not found.",{status:404,headers});
  const pdf=asset==="pdf";
  return new Response(result.stream,{headers:{...headers,"Content-Type":pdf?"application/pdf":"image/png","Content-Length":String(result.blob.size),...(pdf?{"Content-Disposition":'inline; filename="'+gridFileName(record)+'"'}:{})}});
 }catch{return new Response("Staffing grid unavailable.",{status:503,headers});}
}
