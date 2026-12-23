import "server-only";
import { randomUUID } from "node:crypto";
import { get,put } from "@vercel/blob";
import { MAX_PDF_BYTES } from "./one-sheet-types";
const CURRENT="event-calendars/current.json", privateAccess={access:"private" as const};
export type CalendarMonth={label:string;page:number};
type CalendarManifest={version:string;months:CalendarMonth[];pdf:string;images:string[]};
export async function calendarCurrent():Promise<CalendarManifest|null>{
  const r=await get(CURRENT,{...privateAccess,useCache:false});
  if(!r||r.statusCode!==200)return null;
  const m:CalendarManifest=await new Response(r.stream).json();
  if(!/^[0-9a-f-]{36}$/.test(m.version)||!Array.isArray(m.months)||!Array.isArray(m.images))throw new Error("Invalid calendar");
  return m;
}
export async function calendarFile(path:string){return get(path,privateAccess);}
export async function publishCalendar(file:File,firstMonth:string){
  if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(firstMonth))throw new Error("Select the month on the first page.");
  if(file.size<5||file.size>MAX_PDF_BYTES)throw new Error("Choose a PDF under 4 MB.");
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw new Error("Choose a valid PDF file.");
  const { PDFParse } = await import("pdf-parse");
  const parser=new PDFParse({data:bytes});
  try{
    const info=await parser.getInfo();
    if(info.total<1||info.total>12)throw new Error("Choose a calendar with 1–12 monthly pages.");
    const version=randomUUID(),base="event-calendars/"+version+"/";
    const rendered=await parser.getScreenshot({desiredWidth:1700,imageDataUrl:false,imageBuffer:true});
    const [year,month]=firstMonth.split("-").map(Number);
    const months:CalendarMonth[]=rendered.pages.map((p,i)=>({page:p.pageNumber,label:new Intl.DateTimeFormat("en-US",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(year,month-1+i,1)))}));
    const images=rendered.pages.map(p=>base+p.pageNumber+".png"),pdf=base+"calendar.pdf";
    await Promise.all([put(pdf,file,{...privateAccess,contentType:"application/pdf"}),...rendered.pages.map((p,i)=>put(images[i],Buffer.from(p.data),{...privateAccess,contentType:"image/png"}))]);
    const data={version,months,pdf,images};
    await put(CURRENT,JSON.stringify(data),{...privateAccess,contentType:"application/json",allowOverwrite:true,cacheControlMaxAge:60});
    return {months,version};
  }finally{await parser.destroy()}
}
