import "server-only";
import { getCartDepartment } from "./cart-tag-types";
import { getCartTag } from "./cart-tag-store";
import { currentSheet,currentPdf } from "./one-sheet-store";
import { splitEventPDF } from "./one-sheet-split";
import { calendarCurrent } from "./calendar-store";
import { getFoodSafetyDocument } from "./food-safety-documents";
import { getFoodSafetyFile } from "./food-safety-store";
import { formatEventDate } from "./one-sheet-types";

export async function documentDetails(kind:string,id:string){
  if(kind==="food-safety"){
    const d=getFoodSafetyDocument(id);
    if(!d)return null;
    const url="/api/food-safety-documents/"+d.id;
    return {title:d.title,name:d.title+".pdf",url,back:"/?section=food-safety",backTitle:"Food Safety",subtitle:d.worksheet?d.worksheet+" worksheet":"",images:undefined as string[]|undefined,initial:1,excelUrl:d.format==="xlsx"?url+"?format=xlsx":undefined,excelName:d.format==="xlsx"?d.name:undefined,worksheet:d.worksheet||undefined};
  }
  if(kind==="cart-tags"){
    const d=getCartDepartment(id);if(!d)return null;
    return {title:d.name+" Cart Tag",name:d.name+" Cart Tag.pdf",url:"/api/cart-tags/"+d.id,back:"/culinary-documents/cart-tags",backTitle:"Cart Tags",subtitle:"",images:undefined as string[]|undefined,initial:1};
  }
  if(kind==="one-sheet"){
    const m=await currentSheet(),page=Number(id),event=m?.events.find(e=>e.page===page);
    if(!m||!event)return null;
    const title=event.title, name=event.date+"-"+title.replace(/[^a-z0-9 -]/gi,"").trim().replace(/\s+/g,"-")+"-One-Sheet.pdf";
    return {title,name,url:"/api/one-sheet/pdf?v="+m.version+"&page="+event.page,back:"/",backTitle:"Dashboard",subtitle:formatEventDate(event.date),images:undefined as string[]|undefined,initial:1};
  }
  if(kind==="calendar"){
    const m=await calendarCurrent();if(!m)return null;
    const initial=Number(id)||1;if(!Number.isInteger(initial)||initial<1||initial>m.months.length)return null;
    return {title:"Event Calendar",name:"MBS-Event-Calendar.pdf",url:"/api/calendar/pdf",back:"/event-calendar",backTitle:"Event Calendar",subtitle:"",images:m.months.map(mo=>"/api/calendar/image/"+mo.page+"?v="+m.version),initial};
  }
  return null;
}

export async function documentBytes(kind:string,id:string){
  if(kind==="food-safety"&&getFoodSafetyDocument(id)){
    const result=await getFoodSafetyFile(id,"pdf");
    return result?.statusCode===200?await new Response(result.stream).arrayBuffer():null;
  }
  if(kind==="cart-tags"&&getCartDepartment(id)){
    const result=await getCartTag(id);
    return result?.statusCode===200?await new Response(result.stream).arrayBuffer():null;
  }
  if(kind==="one-sheet"){
    const m=await currentSheet(),page=Number(id);
    if(!m||!m.events.some(e=>e.page===page))return null;
    const path=m.eventFiles?.[String(page)];
    const result=await currentPdf(path||m.pathname);
    if(result?.statusCode!==200)return null;
    const bytes=await new Response(result.stream).arrayBuffer();
    return path?bytes:new Uint8Array(await splitEventPDF(bytes,m.events,page)).buffer;
  }
  return null;
}
