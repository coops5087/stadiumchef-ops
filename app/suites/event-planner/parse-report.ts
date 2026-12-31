import type {SweepReport,SweepLine} from "./transfer";
export const MAX_PDF_BYTES=4_000_000;
const categories=["Bread","Cold Food","Condiment","Condiments","Desserts","Dessert","Hot Food","Pizza"];
function dateIso(s:string){const [m,d,y]=s.split("/").map(Number);if(y<2000||y>2099)throw Error("Invalid report date.");const date=new Date(Date.UTC(y,m-1,d));if(date.getUTCMonth()!==m-1||date.getUTCDate()!==d)throw Error("Invalid report date.");return date.toISOString().slice(0,10)}
// Work only on the Combined item tables. Free-text kitchen notes and customer data are never returned.
export function parsePages(pages:{num:number;text:string}[]):SweepReport{
 if(!pages.length||pages.length>60)throw Error("Use a Kitchen Summary PDF with 60 pages or fewer.");
 const rows:SweepLine[]=[],seen=new Set<string>();
 let category="",eventKey="",date="",time="",reportDate="",combined=false,hasNotes=false,fullScope=false;
 for(const p of pages){
  const text=p.text.replace(/\u00a0/g," ").replace(/\r/g,"");
  if(!/Kitchen Summary Report/i.test(text))throw Error("This does not appear to be a complete Kitchen Summary Report.");
  const header=text.match(/Page:\s*(\d{1,2}\/\d{1,2}\/\d{4})\s+\d{1,2}:\d{2}\s+(\d+)\s+of\s+(\d+)/i);
  if(!header||Number(header[2])!==p.num||Number(header[3])!==pages.length)throw Error("Report page numbering could not be verified. Export all pages again.");
  const printed=dateIso(header[1]);if(reportDate&&reportDate!==printed)throw Error("Pages have inconsistent report dates.");reportDate=printed;
  if(/Kitchen Notes Combined/i.test(text))hasNotes=true;
  if(/Level:\s*All\s+Pantry:\s*All\s+Suite:\s*All/i.test(text))fullScope=true;
  const heading=text.match(/Kitchen Summary Combined\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2}(?::\d{2})?\s*[AP]M)\s+thru\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2}(?::\d{2})?\s*[AP]M)/i);
  if(heading){
   combined=true;const d=dateIso(heading[1]),e=dateIso(heading[3]),t=heading[2].replace(/\s+/g," ").toUpperCase(),u=heading[4].replace(/\s+/g," ").toUpperCase();
   if(d!==e||t!==u)throw Error("This report covers multiple event times. Export one event at a time.");
   const key=d+" "+t;if(eventKey&&eventKey!==key)throw Error("Report has mixed event dates or times.");
   date=d;time=t;eventKey=key;
   const tail=text.slice((heading.index||0)+heading[0].length).trim();category=categories.find(c=>tail.startsWith(c+"\n"))||"";
   if(!category)throw Error("Unrecognized item category on page "+p.num+".");
  }
  const table=text.match(/Item Number\s+Item Description\s+Qty\.?\s*\n/i);
  if(!table){if(combined)throw Error("Combined summary is missing its item table on page "+p.num+".");continue;}
  if(!combined||!category)throw Error("Item table found before the Combined summary.");
  let count=0;for(const line of text.slice((table.index||0)+table[0].length).split("\n").map(l=>l.trim()).filter(Boolean)){
   const match=line.match(/^(\d{1,12})\s+(.{1,250}?)\s+([\d,]+)$/);
   if(!match)throw Error("Could not read an item row on page "+p.num+". Re-export a text PDF rather than a scan.");
   const qty=Number(match[3].replace(/,/g,""));if(!Number.isSafeInteger(qty)||qty<0||qty>9999)throw Error("Quantity outside supported range on page "+p.num+".");
   const id=match[1];if(seen.has(id))throw Error("Item "+id+" appears more than once; export the combined report instead of individual suites.");
   seen.add(id);rows.push({id,name:match[2].replace(/\s+/g," "),qty,category,page:p.num});count++;
  }
  if(!count)throw Error("Empty item table on page "+p.num+".");
 }
 if(!eventKey||!rows.length||rows.length>1000)throw Error("No valid Combined item rows found. Upload a one-event Kitchen Summary Report.");
 return {date,time,reportDate,eventKey,fullScope,pageCount:pages.length,hasNotes,rows};
}
