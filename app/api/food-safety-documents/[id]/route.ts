import {NextRequest,NextResponse} from "next/server";
import {getFoodSafetyDocument,XLSX_MIME} from "../../../food-safety-documents";
import {getFoodSafetyFile,saveFoodSafetyFile} from "../../../food-safety-store";
import {isOwnerSession,OWNER_COOKIE,sameOrigin} from "../../../one-sheet-auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"};
const err=(error:string,status:number)=>NextResponse.json({error},{status,headers});
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const {id}=await params,d=getFoodSafetyDocument(id);
  if(!d)return err("Document not found.",404);
  const format=request.nextUrl.searchParams.get("format")==="xlsx"?"xlsx":"pdf";
  if(format==="xlsx"&&d.format!=="xlsx")return err("Excel file not available.",404);
  try{
    const f=await getFoodSafetyFile(id,format);
    if(!f||f.statusCode!==200)return err("Document not available.",404);
    const name=format==="xlsx"?d.name:d.title+".pdf";
    const download=format==="xlsx"||request.nextUrl.searchParams.get("download")==="1";
    return new Response(f.stream,{headers:{...headers,"Content-Type":format==="xlsx"?XLSX_MIME:"application/pdf","Content-Length":String(f.blob.size),"Content-Disposition":(download?"attachment":"inline")+'; filename="'+name+'"'}});
  }catch{return err("Document temporarily unavailable.",503)}
}
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  if(!isOwnerSession(request.cookies.get(OWNER_COOKIE)?.value))return err("Sign in as StadiumChef first.",401);
  if(!sameOrigin(request))return err("Request not allowed.",403);
  const {id}=await params;
  if(!getFoodSafetyDocument(id))return err("Document not found.",404);
  if(Number(request.headers.get("content-length")||0)>4_100_000)return err("Files are too large.",413);
  try{
    const form=await request.formData(),original=form.get("file"),preview=form.get("preview");
    if(!(original instanceof File))return err("Choose a file.",400);
    await saveFoodSafetyFile(id,original,preview instanceof File?preview:null);
    return NextResponse.json({ok:true},{headers});
  }catch(error){console.error("Food safety document upload failed",error instanceof Error?error.message:"Unknown");return err("Unable to save the document. Verify the file type and size.",422)}
}
