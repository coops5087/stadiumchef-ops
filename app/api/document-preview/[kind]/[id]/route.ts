import { documentBytes } from "../../../../document-source";
import { PDFDocument } from "pdf-lib";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
export async function GET(request:Request,{params}:{params:Promise<{kind:string;id:string}>}){
  const {kind,id}=await params;
  const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"};
  try{
    const bytes=await documentBytes(kind,id);
    if(!bytes)return new Response("Document not found.",{status:404,headers});
    const query=new URL(request.url).searchParams;
    if(query.get("info")==="1"){
      const pdf=await PDFDocument.load(bytes);
      return Response.json({pages:pdf.getPageCount()},{headers});
    }
    const page=Number(query.get("page")||1);
    if(!Number.isInteger(page)||page<1||page>30)return new Response("Invalid page.",{status:400,headers});
    const {PDFParse}=await import("pdf-parse");
    const parser=new PDFParse({data:new Uint8Array(bytes)});
    try{
      const r=await parser.getScreenshot({partial:[page],desiredWidth:1600,imageDataUrl:false,imageBuffer:true});
      const image=r.pages[0];if(!image)return new Response("Page not found.",{status:404,headers});
      return new Response(Buffer.from(image.data),{headers:{...headers,"Content-Type":"image/png","Content-Length":String(image.data.length)}});
    }finally{await parser.destroy()}
  }catch(e){console.error("Document preview",e instanceof Error?e.message:"Failed");return new Response("Preview unavailable.",{status:503,headers})}
}
