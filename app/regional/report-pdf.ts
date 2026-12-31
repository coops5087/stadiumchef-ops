import {PDFDocument,StandardFonts,rgb,type PDFFont,type PDFPage} from "pdf-lib";
import {regionalDate,regionalStamp,regionalPhotoUrl,visitRef,type Visit} from "../regional-types";

const W=612,H=792,M=40;
const black=rgb(.06,.07,.08),dark=rgb(.13,.15,.18),red=rgb(.76,.08,.15),muted=rgb(.33,.36,.40),line=rgb(.84,.85,.87),white=rgb(1,1,1);
function safeText(font:PDFFont,text:string){
 return Array.from(text.replace(/\r/g,"").replace(/\t/g,"    ")).map(c=>{if(c==="\n")return c;try{font.encodeText(c);return c;}catch{return c.normalize("NFKD").replace(/[^\x20-\x7e]/g,"")||"?";}}).join("");
}
function wrap(font:PDFFont,value:string,width:number,size:number){
 const out:string[]=[];
 for(const paragraph of safeText(font,value).split("\n")){
  let line="";
  for(const word of paragraph.split(/\s+/)){
   if(!word)continue;
   if(font.widthOfTextAtSize(word,size)>width){
    if(line){out.push(line);line="";}
    for(const char of word){if(line&&font.widthOfTextAtSize(line+char,size)>width){out.push(line);line="";}line+=char;}
   }else if(line&&font.widthOfTextAtSize(line+" "+word,size)>width){out.push(line);line=word;}
   else line+=(line?" ":"")+word;
  }
  out.push(line);
 }
 return out;
}
export async function buildVisitPdf(visit:Visit,onProgress?:(done:number,total:number)=>void){
 if(!visit.submittedAt)throw Error("Submit the visit before preparing its report.");
 const pdf=await PDFDocument.create(),regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 pdf.setTitle("Taste of Game Day | Mercedes-Benz Stadium");pdf.setAuthor("StadiumOps");pdf.setSubject(visit.title||visitRef(visit.id));
 let page:PDFPage;let y=0;
 const text=(value:string,x:number,top:number,size=11,font=regular,color=dark)=>page.drawText(safeText(font,value),{x,y:H-top-size,size,font,color});
 function newPage(){
  page=pdf.addPage([W,H]);page.drawRectangle({x:0,y:H-74,width:W,height:74,color:black});page.drawRectangle({x:0,y:H-76,width:W,height:2,color:red});
  text("STADIUM",M,19,20,bold,white);text("OPS",M+94,19,20,bold,rgb(1,.25,.29));
  text("REGIONAL LEADERSHIP",M,47,9,bold,rgb(.78,.80,.83));text("TASTE OF GAME DAY",W-M-120,35,10,bold,white);
  y=98;
 }
 function paragraph(value:string,x:number,width:number,size:number,font=regular,color=dark,gap=5){
  for(const l of wrap(font,value,width,size)){text(l,x,y,size,font,color);y+=size+gap;}
 }
 newPage();
 paragraph("Taste of Game Day",M,W-2*M,28,bold,black,6);
 paragraph("Mercedes-Benz Stadium",M,W-2*M,17,bold,dark,5);
 if(visit.title)paragraph(visit.title,M,W-2*M,13,regular,muted,4);
 y+=4;
 paragraph("Visit started: "+regionalStamp(visit.createdAt),M,W-2*M,10,regular,muted);
 paragraph("Submitted: "+regionalStamp(visit.submittedAt),M,W-2*M,10,regular,muted);
 if(visit.lead)paragraph("Visit lead: "+visit.lead,M,W-2*M,11,bold,dark);
 y+=10;
 const metrics=[["TASTINGS",String(visit.items.length)],["LOCATIONS",String(new Set(visit.items.map(i=>i.location.toLowerCase())).size)],["TASTERS",String(new Set(visit.items.map(i=>i.taster.toLowerCase())).size)]];
 const mw=(W-2*M-16)/3;
 metrics.forEach(([label,value],i)=>{const x=M+i*(mw+8);page.drawRectangle({x,y:H-y-54,width:mw,height:54,color:rgb(.95,.96,.97),borderColor:line,borderWidth:.7});text(label,x+12,y+9,9,bold,muted);text(value,x+12,y+25,21,bold,black);});y+=74;
 paragraph("Tasting Findings",M,W-2*M,19,bold,black,4);y+=4;
 let count=0;
 for(const item of visit.items){
  let image:Awaited<ReturnType<typeof pdf.embedJpg>>|undefined;
  if(item.photo){
   const r=await fetch(regionalPhotoUrl(visit.id,item.id),{cache:"no-store"});
   if(!r.ok)throw Error("A saved photo could not be loaded. Unlock Regional Leadership Corner if needed and retry the report.");
   image=await pdf.embedJpg(await r.arrayBuffer());
  }
  const label=String(count+1).padStart(2,"0");
  const nameLines=wrap(bold,item.food,W-2*M-52,16);
  const metaLines=wrap(regular,"Location: "+item.location+"  |  Tasted by: "+item.taster,W-2*M-24,11);
  const hasPhoto=!!image;const noteWidth=hasPhoto?W-2*M-24-216:W-2*M-24;
  const notesLines=wrap(regular,item.notes||"No notes added.",noteWidth,11);
  if(y+Math.max(120,18+nameLines.length*20+metaLines.length*15+(hasPhoto?166:24))>H-54)newPage();
  const top=y;
  page.drawRectangle({x:M,y:H-top-28,width:32,height:28,color:red});
  text(label,M+7,top+6,12,bold,white);
  let ty=top+2;
  for(const l of nameLines){text(l,M+42,ty,16,bold,black);ty+=20;}
  y=Math.max(top+36,ty+5);
  for(const l of metaLines){text(l,M+4,y,11,regular,dark);y+=15;}
  text(regionalStamp(item.createdAt),M+4,y,9,regular,muted);y+=18;
  const notesTop=y,notesPage=page;
  text("TASTING NOTES",M+4,y,9,bold,muted);y+=17;
  if(image){
   const iw=202,ih=150,scale=Math.min(iw/image.width,ih/image.height),dx=W-M-iw,dy=H-notesTop-ih;
   page.drawRectangle({x:dx,y:dy,width:iw,height:ih,color:rgb(.95,.96,.97),borderColor:line,borderWidth:.6});
   page.drawImage(image,{x:dx+(iw-image.width*scale)/2,y:dy+(ih-image.height*scale)/2,width:image.width*scale,height:image.height*scale});
  }
  for(const l of notesLines){
   if(y+15>H-55){
    newPage();paragraph(item.food+" — continued",M,W-2*M,16,bold,black,5);text("TASTING NOTES",M+4,y,9,bold,muted);y+=18;
   }
   text(l,M+4,y,11,regular,dark);y+=15;
  }
  if(hasPhoto&&page===notesPage&&y>=notesTop&&y<notesTop+150)y=notesTop+150;
  y+=12;page.drawLine({start:{x:M,y:H-y},end:{x:W-M,y:H-y},thickness:.7,color:line});y+=20;
  count++;onProgress?.(count,visit.items.length);
 }
 const pages=pdf.getPages();
 pages.forEach((p,i)=>{p.drawLine({start:{x:M,y:38},end:{x:W-M,y:38},thickness:.7,color:line});p.drawText("StadiumOps  |  "+visitRef(visit.id),{x:M,y:23,size:9,font:regular,color:muted});p.drawText("Page "+(i+1)+" of "+pages.length,{x:W-M-70,y:23,size:9,font:regular,color:muted});});
 const bytes=await pdf.save();
 const filename="Taste-of-Game-Day-Mercedes-Benz-Stadium-"+visit.createdAt.slice(0,10)+"-"+visitRef(visit.id)+".pdf";
 return new File([new Uint8Array(bytes)],filename,{type:"application/pdf"});
}
export function emailBody(visit:Visit){
 return ["Taste of Game Day – Mercedes-Benz Stadium",visit.title||regionalDate(visit.createdAt),"Visit: "+regionalStamp(visit.createdAt),"Submitted: "+regionalStamp(visit.submittedAt||visit.updatedAt),visit.lead?"Visit lead: "+visit.lead:"",visit.items.length+" tastings documented.","Please see the attached full report, including tasting notes and photos.","",...visit.items.map((i,n)=>(n+1)+". "+i.food+" | "+i.location+" | "+i.taster)].filter(Boolean).join("\n");
}
