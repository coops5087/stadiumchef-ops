import {NextRequest,NextResponse} from "next/server";
import {sameOrigin} from "../../../../one-sheet-auth";
import {PLANNER_AUTH_COOKIE,validPlannerSession} from "../../../../suites-event-planner-auth";
import {MAX_PDF_BYTES,parsePages} from "../../../../suites/event-planner/parse-report";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function POST(request:NextRequest){
 const reply=(value:unknown,status=200)=>NextResponse.json(value,{status,headers});
 if(!sameOrigin(request))return reply({error:"Open Event Planner directly in StadiumOps."},403);
 if(!validPlannerSession(request.cookies.get(PLANNER_AUTH_COOKIE)?.value))return reply({error:"Your Management PIN session expired. Reopen Event Planner."},401);
 if(!request.headers.get("content-type")?.startsWith("application/pdf"))return reply({error:"Upload a PDF report."},415);
 const length=Number(request.headers.get("content-length")||0);if(length>MAX_PDF_BYTES)return reply({error:"Use a PDF smaller than 4 MB."},413);
 let parser:import("pdf-parse").PDFParse|undefined;
 try{
  const bytes=new Uint8Array(await request.arrayBuffer());if(bytes.length>MAX_PDF_BYTES)return reply({error:"Use a PDF smaller than 4 MB."},413);
  if(Buffer.from(bytes.slice(0,5)).toString()!=="%PDF-")return reply({error:"Invalid PDF file."},400);
  const {PDFParse}=await import("pdf-parse");parser=new PDFParse({data:bytes});const result=await parser.getText();
  try{return reply({report:parsePages(result.pages)});}catch(e){return reply({error:e instanceof Error?e.message:"Invalid summary report."},422);}
 }catch{return reply({error:"Could not read this PDF. Export the Kitchen Summary Report as a text PDF and try again."},422);}
 finally{if(parser)await parser.destroy().catch(()=>{});}
}
