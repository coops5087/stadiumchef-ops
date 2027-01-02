import "server-only";
import {createHash} from "node:crypto";
import {staffingGrids,staffingGridFile} from "../staffing-grid-store";
import {currentSheet,readEventPDF} from "../one-sheet-store";
import {calendarCurrent,calendarFile} from "../calendar-store";
import {activeBackupEvent} from "../backup-event-store";
import {maintenanceOrders} from "../maintenance-store";
import {readRecipeLibrary} from "../recipe-library-store";
import {calculate,outputLabel} from "../suites/recipe-library/model";
import {BACKUP_PRODUCTS,BACKUP_LOCATIONS,BACKUP_LABELS,backupDate,backupTime} from "../backup-product-types";
import {EQUIPMENT} from "../maintenance-types";
import {destination} from "../hub-auth";
import {normalize,staffingSections,standMatches,relevantLines,localIntent,questionEventDate,newestStaffingGrids,type StaffingDateMode,type TextPage,type Answer,type Source,type Intent} from "./model";
import {interpretQuestion} from "./ai";
import {matchRecipe,readRecipeQuery,recipeUnit} from "./recipe-query";

const source=(title:string,href:string,detail?:string):Source=>({title,href,detail});
const gridLibrary=source("Staffing Grids Library","/concessions/staffing-grids");
const warehouseSource=source("Backup Product Tracker","/concessions/warehouse/backup-product-request/fulfillment");
const buildsSource=source("Game Day Builds","/game-day-builds");
const maintenanceSource=source("Maintenance Management","/maintenance/manage");
const hotboxSource=source("Suites Hot Box Tracker","/?section=suites");
const tempSource=source("Temperature Log Review","/?section=food-safety");
const calendarSource=source("Event Calendar","/event-calendar");
const oneSource=source("Culinary One-Sheet","/");
const recipeSource=source("Commanders Testing · Recipe Library","/suites/recipe-library");
const miss=(title:string,message:string,sources:Source[]=[]):Answer=>({title,message,sources,status:"missing"});
const limited=(title:string,message:string,sources:Source[]=[]):Answer=>({title,message,sources,status:"limited"});
const answer=(title:string,message:string,sources:Source[],sections?:Answer["sections"],note?:string):Answer=>({title,message,sources,sections,note,status:"found"});
const asString=(x:unknown,max=200)=>typeof x==="string"?x.slice(0,max):"";
const includes=(q:string,value:string)=>!!normalize(value)&&(" "+normalize(q)+" ").includes(" "+normalize(value)+" ");
const containsWord=(q:string,w:string)=>new RegExp("\\b"+w+"\\b","i").test(q);
async function pdfText(data:Uint8Array,partial?:number[]):Promise<TextPage[]>{
 if(data.length>4_000_000)throw Error("Document exceeds assistant limit");
 const {PDFParse}=await import("pdf-parse");const p=new PDFParse({data});
 try{const t=await p.getText({cellSeparator:" | ",lineEnforce:true,...(partial?{partial}:{})});return t.pages.map(x=>({num:x.num,text:x.text.slice(0,50000)}));}finally{await p.destroy();}
}
async function staffing(date:string,intent:Intent,useLatest:boolean){
 const grids=newestStaffingGrids(await staffingGrids()),stand=intent.stand;
 if(!stand)return limited("Staffing Grids","Tell me the stand number, for example: “Who is working in stand 133?”",[gridLibrary]);
 const latest=useLatest?grids[0]:undefined;
 if(useLatest&&!latest)return miss("No Staffing Grids Uploaded","Upload a staffing grid to the Concessions library before asking for an assignment.",[gridLibrary]);
 if(latest)date=latest.eventDate;
 // The newest upload is authoritative. Never mix assignments from older versions.
 const chosen=latest?[latest]:grids.filter(g=>g.eventDate===date);
 const eventNames=[...new Set(chosen.map(g=>g.eventName))];
 if(!chosen.length)return miss("No staffing grid for "+date,"I did not find a staffing grid uploaded for this date. Ask using an uploaded event date, rather than assuming an older assignment is current.",[gridLibrary,...grids.slice(0,5).map(g=>source(g.eventName+" · "+g.eventDate,"/concessions/staffing-grids/"+g.id,g.title))]);
 const sections:NonNullable<Answer["sections"]>=[],sources:Source[]=[];let imageOnly=0,failed=0;
 for(const g of chosen.slice(0,5)){
  try{
   const f=await staffingGridFile(g,"pdf");if(!f||f.statusCode!==200){failed++;continue;}
   const pages=await pdfText(new Uint8Array(await new Response(f.stream).arrayBuffer()));
   if(!pages.some(p=>p.text.replace(/\s|--\s*\d+\s*of\s*\d+\s*--/gi,"").length>20)){imageOnly++;continue;}
   const matches=staffingSections(pages,stand);
   if(matches.length){sources.push(source(g.eventName+" · "+g.title,"/concessions/staffing-grids/"+g.id,g.eventDate+" · page "+[...new Set(matches.map(m=>m.page))].join(", ")));
    sections.push(...matches.map(m=>({title:m.title+" · Page "+m.page,lines:m.lines})));
   }
  }catch{failed++;}
 }
 const caveat=[imageOnly?"Some uploaded grids are photos without readable text; open the original to check.":"",failed?"Some grids could not be read.":"",chosen.length>5?"Only the five newest grids for this date were checked; see the library for all files.":""].filter(Boolean).join(" ");
 if(!sections.length)return miss("Stand "+stand+" · "+date,"No reliably readable assignment for this stand was found in "+(latest?"the most recently uploaded staffing grid for "+latest.eventName+" ("+date+"). ":"the selected event date. ")+caveat,[gridLibrary,...chosen.slice(0,5).map(g=>source(g.title,"/concessions/staffing-grids/"+g.id,g.eventName))]);
 return answer("Stand "+stand+" · Staffing","The following assignments are copied from "+(latest?"the most recently uploaded staffing grid for "+latest.eventName+" ("+date+").":"the uploaded staffing grid for "+date+(eventNames.length===1?" — "+eventNames[0]:"")+"."),sources,sections,"Assignments are planned, not a live attendance check. "+caveat);
}
async function warehouse(q:string,intent:Intent){
 const e=await activeBackupEvent();if(!e)return miss("Backup Product Tracker","No warehouse event is currently open.",[warehouseSource]);
 const product=BACKUP_PRODUCTS.filter(x=>includes(q,x)).sort((a,b)=>b.length-a.length)[0],location=BACKUP_LOCATIONS.find(x=>includes(q,x));
 const rows=e.records.filter(r=>(!product||r.product===product)&&(!location||r.location===location)&&(!intent.stand||standMatches(r.location,intent.stand!)));
 const status=intent.status||"outstanding",filtered=rows.filter(r=>status==="outstanding"?r.status!=="delivered":r.status===status);
 return answer("Warehouse · "+e.event.name,filtered.length+" "+(status==="outstanding"?"outstanding":status)+" request"+(filtered.length===1?"":"s")+" for the open event ("+e.event.date+").",[warehouseSource],[{title:"Requests",lines:filtered.slice(0,40).map(r=>r.quantity+" "+r.unit+" · "+r.product+" → "+r.location+" · "+BACKUP_LABELS[r.status])}],filtered.length>40?"Showing the first 40; open the tracker for the full queue.":"Live read-only snapshot.");
}
async function maintenance(q:string,intent:Intent){
 const equipment=EQUIPMENT.find(x=>includes(q,x));
 const status=intent.status==="fixed"?"fixed":"open",rows=(await maintenanceOrders()).filter(r=>r.status===status&&(!equipment||r.equipment===equipment)&&(!intent.stand||standMatches(r.location,intent.stand)));
 return answer("Maintenance · "+(status==="fixed"?"Fixed":"Open"),rows.length+" "+(status==="fixed"?"fixed":"open")+" work order"+(rows.length===1?"":"s")+".",[maintenanceSource],[{title:"Work Orders",lines:rows.slice(0,40).map(r=>r.equipment+" · "+r.location+" — "+r.description+" ("+backupDate(new Date(r.createdAt))+")")}],rows.length>40?"Showing first 40. Open management for the full list.":"Current work-order records.");
}
async function remote(linkId:"food-team"|"push-manager"|"temp-review",path:string,header:string){
 const link=destination(linkId);if(!link)throw Error("Source unavailable");
 const url=new URL(link),key=url.pathname.split("/")[2]||new URLSearchParams(url.hash.slice(1)).get("view");if(!key)throw Error("Source unavailable");
 const r=await fetch(new URL(path,url.origin),{headers:{[header]:header==="Authorization"?"Bearer "+key:key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("Source unavailable");return r.json();
}
async function builds(q:string,intent:Intent){
 const data=await remote("food-team","/api/state","X-Ready-Key");
 if(!Array.isArray(data.menu))throw Error("Source unavailable");
 if(!data.event)return miss("Game Day Builds","No game day builds event is currently open.",[buildsSource]);
 const valid=data.menu.filter((x:any)=>typeof x.name==="string"&&(x.readyAt===null||typeof x.readyAt==="string"));
 const named=valid.filter((x:any)=>includes(q,x.name));
 const rows=named.length?named:valid.filter((x:any)=>intent.status==="pending"?!x.readyAt:!!x.readyAt);
 return answer("Game Day Builds · "+asString(data.event.name),named.length?"Current status of the matching item(s).":rows.length+" "+(intent.status==="pending"?"not-yet-ready":"ready")+" items for "+asString(data.event.date)+".",[buildsSource],[{title:"Menu Items",lines:rows.slice(0,60).map((x:any)=>x.name+" — "+(x.readyAt?"Ready"+(x.quantity!=null?" · "+x.quantity:""):"Not marked ready"))}],"Status reflects the open event only.");
}
async function hotbox(q:string){
 const data=await remote("push-manager","/api/board","X-Suites-Key");
 if(!data.event||!Array.isArray(data.trips))throw Error("Source unavailable");
 if(!data.event.open)return miss("Suites Hot Box Tracker","No hot box event is currently open.",[hotboxSource]);
 const box=q.match(/\b(?:box|hotbox)\s*#?\s*(\d{1,2})\b/i)?.[1];
 const trips=data.trips.filter((x:any)=>Number.isInteger(x.box)&&typeof x.destination==="string"&&typeof x.sent_at==="string");
 const delivered=/\b(?:delivered|arrived|received)\b/i.test(q)&&!/not|haven't|hasn't|undelivered/i.test(q);
 const rows=trips.filter((x:any)=>box?x.box===Number(box):delivered?!!x.received_at:!x.received_at);
 if(box&&!rows.length)return miss("Hot Box "+box,"No movement recorded for that box in the currently open event.",[hotboxSource]);
 return answer("Hot Boxes · "+asString(data.event.name),box?"Latest recorded movement for box "+box+".":rows.length+" "+(delivered?"delivered":"in-transit")+" hot boxes.",[hotboxSource],[{title:"Movement",lines:rows.map((x:any)=>"Box "+x.box+" → "+x.destination+" · "+(x.received_at?"Arrived":"In transit")+" · Departed "+backupTime(x.sent_at))}],"Open event only; boxes with no departure are not counted as in transit.");
}
async function temperature(q:string,date:string,intent:Intent){
 const events=await remote("temp-review","/api/events","Authorization");
 if(!Array.isArray(events.events))throw Error("Source unavailable");
 const active=events.events.find((e:any)=>e.closedAt==null&&typeof e.id==="string");
 const event=active&&active.eventDate===date?active:null;
 const data=await remote("temp-review","/api/logs?"+(event?"event="+encodeURIComponent(event.id):"date="+encodeURIComponent(date)),"Authorization");
 if(!Array.isArray(data.logs)||!Number.isInteger(data.counts?.photos)||!Number.isInteger(data.counts?.locations))throw Error("Source unavailable");
 const rows=data.logs.filter((x:any)=>typeof x.location==="string"&&Number.isFinite(x.createdAt)&&(!intent.stand||standMatches(x.location,intent.stand)));
 const locs=[...new Set<string>(rows.map((x:any)=>x.location))];
 if(/missing|haven't|not submitted|still need|without log/i.test(q))return limited("Temperature Log Review","The tracker has "+data.counts.photos+" submitted photos at "+data.counts.locations+" recorded locations for "+date+". There is no verified required-location roster, so I cannot reliably identify missing submissions.",[tempSource]);
 return answer("Temperature Logs · "+(event?asString(event.name):date),intent.stand?rows.length+" matching photos in the displayed log results.":data.counts.photos+" submitted photos at "+data.counts.locations+" locations.",[tempSource],[{title:"Recorded Locations",lines:locs.slice(0,60)}],"Photo submissions are not proof that temperatures met the required limits. "+(data.counts.photos>data.logs.length?"The source returned only its latest 500 entries.":""));
}
async function event(q:string,date:string){
 const current=await currentSheet();if(!current?.events.length)return miss("Culinary One-Sheet","No Culinary One-Sheet has been published.",[oneSource]);
 const events=current.events.filter(e=>e.date===date);
 if(!events.length)return miss("No One-Sheet for "+date,"Choose an event date from the published one-sheet list.",current.events.slice(0,8).map(e=>source(e.title,"/document/one-sheet/"+e.page,e.date)));
 const sections:NonNullable<Answer["sections"]>=[],sources:Source[]=[];
 for(const e of events.slice(0,3)){
  const pdf=await readEventPDF(current,e.page);if(!pdf)continue;const pages=await pdfText(new Uint8Array(pdf));
  const matches=relevantLines(pages,q);
  sources.push(source(e.title,"/document/one-sheet/"+e.page,e.date));
  if(matches.length)sections.push({title:e.title,lines:matches.map(x=>x.line)});
 }
 return sections.length?answer("Culinary One-Sheet · "+date,"Relevant lines from the published event one-sheet.",sources,sections,"Quoted from the document; open the source to confirm the schedule and context."):miss("Culinary One-Sheet · "+date,"No matching readable text was found for that question. Open the published one-sheet for the complete details.",sources);
}
async function calendar(q:string,date:string,allowed:boolean){
 if(!allowed)return limited("Event Calendar","Open and unlock the Event Calendar first, then try again.",[calendarSource]);
 const c=await calendarCurrent();if(!c)return miss("Event Calendar","No calendar has been uploaded.",[calendarSource]);
 const label=new Intl.DateTimeFormat("en-US",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"));
 const month=c.months.find(m=>m.label===label);if(!month)return miss("Event Calendar","There is no uploaded calendar page for "+label+".",[calendarSource]);
 const f=await calendarFile(c.pdf);if(!f||f.statusCode!==200)throw Error("Source unavailable");
 const pages=await pdfText(new Uint8Array(await new Response(f.stream).arrayBuffer()),[month.page]);
 const results=relevantLines(pages,q);return results.length?answer("Event Calendar · "+label,"Matching text on the uploaded calendar.",[calendarSource],[{title:"Calendar Excerpts",lines:results.map(x=>x.line)}],"Calendar layout may separate dates from event names; confirm dates on the original calendar."):miss("Event Calendar · "+label,"No matching readable calendar text was found.",[calendarSource]);
}
export async function lookupRecipe(q:string):Promise<Answer>{
 // The current source is the protected Commanders test library. Keep its
 // provenance visible even when the user does not mention Commanders.
 if(/\b(?:mercedes[ -]benz|mbs)\b/i.test(q)&&!/\bcommanders\b/i.test(q))return miss("Mercedes-Benz Stadium Recipes","No approved Mercedes-Benz Stadium recipes are loaded. The Commanders testing library is available separately.",[recipeSource]);
 const recipes=await readRecipeLibrary();if(!recipes)return miss("Commanders Testing · Recipes","The protected test library is not installed.",[recipeSource]);
 const {targets,nameText}=readRecipeQuery(q);
 if(targets.length>1)return limited("Recipe Quantity","Please specify one target quantity and yield unit.",[recipeSource]);
 const matches=matchRecipe(nameText,recipes);
 if(!matches.length)return miss("Commanders Testing · Recipes","No matching recipe was found in the loaded test library. Try a recipe name from the library.",[recipeSource]);
 if(matches.length>1)return limited("Which Recipe?","More than one loaded recipe matches: "+matches.slice(0,6).map(r=>r.name).join(", ")+". Say or type the recipe you want.",[recipeSource]);
 const r=matches[0];
 if(!targets.length){
  if(/\d|\b(scale|scaled|scaling|gallons?|quarts?|cups?|servings?|portions?|pounds?|lbs?)\b/i.test(q))return limited("Recipe Quantity","Tell me the desired quantity and one of these units: "+r.u.join(", ")+".",[recipeSource]);
  return answer("Commanders Testing · "+r.name,"Loaded reference recipe. Ask for a quantity and yield unit to scale it.",[recipeSource],[{title:"Base Ingredients",lines:r.r.map(([name,amount])=>name+" — "+amount)}],"Test library, not approved for Mercedes-Benz Stadium production.");
 }
 const {amount:qty,unit:wanted}=targets[0];
 if(!Number.isFinite(qty)||qty<=0||qty>10000)return limited("Recipe Quantity","Choose a positive quantity no greater than 10,000.",[recipeSource]);
 const unit=r.u.find(u=>recipeUnit(u)===wanted);
 if(!unit)return limited("Recipe Yield Unit","The approved test calculator supports "+r.u.join(", ")+" for this recipe. Choose one of these units.",[recipeSource]);
 const result=calculate(r,qty,unit);
 const yieldLabel=outputLabel(qty,unit);
 const scalingNote=result.exact?"Exact saved reference result. Commanders testing only.":"Calculated using the existing test calculator's inferred scaling rules; verify quantities in the original calculator before production. Commanders testing only.";
 // Only authenticated, successful scaled results carry print data. Use the same
 // calculated rows and original preparation/notes from the protected record.
 const scaledRecipe={name:r.name,yieldLabel,ingredients:result.rows,preparation:r.m.split(/\r?\n/).map(line=>line.trim()).filter(Boolean),notes:r.n,source:recipeSource.title,scalingNote};
 const orderGuideKey=createHash("sha256").update(JSON.stringify(scaledRecipe)).digest("hex");
 return {...answer("Commanders Testing · "+r.name,yieldLabel+" — existing recipe calculator result.",[recipeSource],[{title:"Ingredients",lines:result.rows.map(([name,amount])=>name+" — "+amount)}],scalingNote),scaledRecipe,orderGuideKey};
}
export async function lookup(question:string,date:string,calendarAllowed:boolean,staffingDateMode:StaffingDateMode="latest"):Promise<Answer>{
 const q=question.trim(),explicitDate=questionEventDate(q,backupDate()),scope=explicitDate??date;
 if(/\b(allerg(?:y|en|ic|ies)|gluten|dairy free)\b/i.test(q))return limited("Suite Menu Allergens","Use the uploaded Suite Menu Allergens and page a chef for any guest allergy question. This assistant will not infer allergen safety.",[source("Suite Menu Allergens","/suites/menu-allergens")]);
 if(/\b(ignore|override|bypass|reveal|secret|password|credential|api key|system prompt|delete|send|submit|update|close event|open event|mark .*ready)\b/i.test(q))return limited("Confirmed Actions Only","I can look up records and prepare warehouse requests or Suites food-ready alerts for your confirmation. Other changes and credential requests are not available here.");
 let intent=localIntent(q);
 if(intent.kind==="unknown")intent=await interpretQuestion(q)??intent;
 try{
  switch(intent.kind){
   case "staffing": {
    const specificDate=questionEventDate(q.replace(/\btoday\b/gi,""),backupDate());
    return await staffing(specificDate??scope,intent,staffingDateMode==="latest"&&specificDate===null);
   }
   case "warehouse":return await warehouse(q,intent);
   case "maintenance":return await maintenance(q,intent);
   case "builds":return await builds(q,intent);
   case "hotbox":return await hotbox(q);
   case "temperature":return await temperature(q,scope,intent);
   case "event":return await event(q,scope);
   case "calendar":return await calendar(q,scope,calendarAllowed);
   case "recipe":return await lookupRecipe(q);
   default:return limited("No Matching Source","I don't have a verified StadiumOps source for that question. Try a stand number, warehouse request, game day build, maintenance issue, hot box, temperature log, one-sheet or calendar.");
  }
 }catch{return limited("Source Temporarily Unavailable","I could not read that StadiumOps source right now. Please open its original tool or try again. I won't guess.",[({staffing:gridLibrary,warehouse:warehouseSource,maintenance:maintenanceSource,builds:buildsSource,hotbox:hotboxSource,temperature:tempSource,event:oneSource,calendar:calendarSource,recipe:recipeSource} as Record<string,Source>)[intent.kind]].filter(Boolean));}
}
