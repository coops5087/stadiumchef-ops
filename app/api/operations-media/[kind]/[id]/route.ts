import {get} from "@vercel/blob";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const base="operations-media/";
export async function GET(request:Request, {params}:{params:Promise<{kind:string;id:string}>}){
 const {kind,id}=await params;
 const video=kind==="concessions"&&id==="chili-reheat";
 const image=kind==="suites-build"&&/^(0[1-9]|[1-3][0-9]|4[0-6])$/.test(id);
 if(!video&&!image)return new Response("Not found",{status:404});
 try{
  const path=video?base+"concessions/v1/chili-reheat.mp4":base+"suites-builds/v1/"+id+".webp";
  const result=await get(path,{access:"private"});
  if(!result||result.statusCode!==200)return new Response("Media is unavailable",{status:404});
  const headers=new Headers({"Content-Type":video?"video/mp4":"image/webp","Cache-Control":"private, max-age=86400","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Content-Disposition":"inline"});
  if(!video)return new Response(result.stream,{headers});
  const bytes=new Uint8Array(await new Response(result.stream).arrayBuffer());
  headers.set("Accept-Ranges","bytes");
  const range=request.headers.get("range");
  if(range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    let start=match?.[1]?Number(match[1]):0;let end=match?.[2]?Math.min(Number(match[2]),bytes.length-1):bytes.length-1;
    if(match&&!match[1]&&match[2]){start=Math.max(bytes.length-Number(match[2]),0);end=bytes.length-1;}
    if(!match||(!match[1]&&!match[2])||start>=bytes.length||start>end){headers.set("Content-Range","bytes */"+bytes.length);return new Response(null,{status:416,headers});}
    headers.set("Content-Range","bytes "+start+"-"+end+"/"+bytes.length);headers.set("Content-Length",String(end-start+1));
    const chunk=bytes.subarray(start,end+1);
    return new Response(new ReadableStream({start(controller){controller.enqueue(chunk);controller.close();}}),{status:206,headers});
  }
  headers.set("Content-Length",String(bytes.length));
  return new Response(new ReadableStream({start(controller){for(let i=0;i<bytes.length;i+=524288)controller.enqueue(bytes.subarray(i,i+524288));controller.close();}}),{headers});
 }catch{return new Response("Could not load media. Please try again.",{status:503})}
}
