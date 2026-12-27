import "server-only";
import { randomUUID } from "node:crypto";
import { get,put,del,BlobPreconditionFailedError } from "@vercel/blob";
import {cleanGridText,validEventDate,validGridId,STAFFING_GRID_DAILY_LIMIT,type StaffingGrid} from "./staffing-grid-types";
import {validateStaffingPdf,renderStaffingPages} from "./staffing-grid-render";

const INDEX="concessions-staffing-grids/index.json",ACCESS={access:"private" as const};
const base=(id:string)=>"concessions-staffing-grids/files/"+id+"/";
const dateOf=(iso:string)=>{
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(iso)).map(p=>[p.type,p.value]));
 return parts.year+"-"+parts.month+"-"+parts.day;
};
export class StaffingGridError extends Error{constructor(message:string,public status=400){super(message);}}
async function readIndex(){
 const result=await get(INDEX,{...ACCESS,useCache:false});
 if(!result)return {records:[] as StaffingGrid[],etag:""};
 if(result.statusCode!==200)throw new Error("Unable to read staffing grid index");
 const data=await new Response(result.stream).json();
 if(!Array.isArray(data.records)||!data.records.every((r:StaffingGrid)=>validGridId(r.id)&&typeof r.eventName==="string"&&validEventDate(r.eventDate)&&typeof r.title==="string"&&Number.isInteger(r.pageCount)&&r.pageCount>0&&r.pageCount<=12&&typeof r.uploadedAt==="string"))throw new Error("Invalid staffing grid index");
 return {records:data.records as StaffingGrid[],etag:result.blob.etag};
}
export async function staffingGrids(){
 const {records}=await readIndex();
 return [...records].sort((a,b)=>b.eventDate.localeCompare(a.eventDate)||a.eventName.localeCompare(b.eventName)||b.uploadedAt.localeCompare(a.uploadedAt));
}
export async function staffingGrid(id:string){
 if(!validGridId(id))return null;
 return (await readIndex()).records.find(r=>r.id===id)||null;
}
async function updateIndex(transform:(records:StaffingGrid[])=>StaffingGrid[]){
 for(let attempt=0;attempt<6;attempt++){
  const old=await readIndex(),records=transform(old.records);
  try{
   await put(INDEX,JSON.stringify({records}),{...ACCESS,contentType:"application/json",cacheControlMaxAge:60,...(old.etag?{ifMatch:old.etag,allowOverwrite:true}:{allowOverwrite:false})});
   return;
  }catch(error){
   if(error instanceof BlobPreconditionFailedError)continue;
   // The first two uploads can race to create the catalog. Re-read before retrying.
   if(!old.etag&&(await readIndex()).etag)continue;
   throw error;
  }
 }
 throw new StaffingGridError("The library is busy. Please try again.",409);
}
function checkLimit(records:StaffingGrid[],today:string){
 if(records.filter(r=>dateOf(r.uploadedAt)===today).length>=STAFFING_GRID_DAILY_LIMIT)throw new StaffingGridError("Today's upload limit has been reached. Please try again tomorrow.",429);
}
export function staffingGridMetadata(form:FormData){
 const eventName=cleanGridText(form.get("eventName"),100),eventDate=String(form.get("eventDate")||"");
 const file=form.get("file");
 if(eventName.length<2||!validEventDate(eventDate))throw new StaffingGridError("Enter the event name and a valid event date.");
 if(!(file instanceof File))throw new StaffingGridError("Choose a PDF file.");
 const title=cleanGridText(form.get("title"),120)||cleanGridText(file.name.replace(/\.pdf$/i,""),120)||"Staffing Grid";
 return {eventName,eventDate,title,file};
}
export async function publishStaffingGrid(form:FormData){
 const {eventName,eventDate,title,file}=staffingGridMetadata(form);
 const now=new Date().toISOString();
 checkLimit((await readIndex()).records,dateOf(now));
 let validated:Awaited<ReturnType<typeof validateStaffingPdf>>;
 try{validated=await validateStaffingPdf(file);}catch(error){throw new StaffingGridError(error instanceof Error?error.message:"Choose a valid PDF.");}
 let images:Buffer[];
 try{images=await renderStaffingPages(validated.bytes,validated.pages);}catch{throw new StaffingGridError("The PDF could not be rendered. Choose a readable, unlocked PDF.",422);}
 const record:StaffingGrid={id:randomUUID(),eventName,eventDate,title,pageCount:validated.pages,uploadedAt:now};
 const paths=[base(record.id)+"grid.pdf",...images.map((_,i)=>base(record.id)+(i+1)+".png")];
 try{
  const uploads=await Promise.allSettled([put(paths[0],file,{...ACCESS,contentType:"application/pdf"}),...images.map((image,i)=>put(paths[i+1],image,{...ACCESS,contentType:"image/png"}))]);
  if(uploads.some(item=>item.status==="rejected"))throw new Error("Staffing grid assets could not be uploaded");
  await updateIndex(records=>{
   if(records.some(row=>row.id===record.id))return records;
   checkLimit(records,dateOf(now));return [...records,record];
  });
  return record;
 }catch(error){
  // Do not remove files if a catalog write succeeded but its response was interrupted.
  let committed:boolean|undefined;
  try{committed=Boolean(await staffingGrid(record.id));}catch{}
  if(committed)return record;
  if(committed===false)await del(paths).catch(()=>{});
  throw error;
 }
}
export async function staffingGridFile(record:StaffingGrid,asset:string){
 if(asset==="pdf")return get(base(record.id)+"grid.pdf",ACCESS);
 const match=asset.match(/^page-([1-9]\d*)$/),page=Number(match?.[1]);
 if(!match||!Number.isInteger(page)||page>record.pageCount)return null;
 return get(base(record.id)+page+".png",ACCESS);
}
export async function removeStaffingGrid(id:string){
 const record=await staffingGrid(id);
 if(!record)return false;
 await updateIndex(records=>records.filter(r=>r.id!==id));
 await del([base(id)+"grid.pdf",...Array.from({length:record.pageCount},(_,i)=>base(id)+(i+1)+".png")]).catch(()=>{});
 return true;
}
