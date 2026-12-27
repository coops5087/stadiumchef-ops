import "server-only";
import { PDFDocument } from "pdf-lib";
import { STAFFING_GRID_MAX_BYTES, STAFFING_GRID_MAX_PAGES } from "./staffing-grid-types";
export async function validateStaffingPdf(file:File){
 if(file.size<5||file.size>STAFFING_GRID_MAX_BYTES)throw new Error("Choose a PDF under 4 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw new Error("Choose a valid PDF file.");
 let doc:PDFDocument;
 try{doc=await PDFDocument.load(bytes);}catch{throw new Error("Choose a readable, unlocked PDF.");}
 const pages=doc.getPageCount();
 if(pages<1||pages>STAFFING_GRID_MAX_PAGES)throw new Error("Choose a PDF with 1–12 pages.");
 for(const p of doc.getPages()){
  const {width,height}=p.getSize();
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<10||height<10||width>14400||height>14400||width/height>4||height/width>4)throw new Error("Choose a PDF with standard page proportions.");
 }
 return {bytes,pages};
}
export async function renderStaffingPages(bytes:Uint8Array,pages:number){
 const {PDFParse}=await import("pdf-parse");
 const parser=new PDFParse({data:bytes});
 try{
  const result=await parser.getScreenshot({desiredWidth:1700,imageDataUrl:false,imageBuffer:true});
  if(result.pages.length!==pages||result.pages.some((p,i)=>p.pageNumber!==i+1||!p.data?.length))throw new Error("The PDF previews could not be created.");
  return result.pages.map(p=>Buffer.from(p.data));
 }finally{await parser.destroy();}
}
