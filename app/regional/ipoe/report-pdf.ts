import {PDFDocument,StandardFonts,rgb,type PDFFont,type PDFPage} from "pdf-lib";
import {accountName,auditRef,dateLabel,stamp,stats,findingRef,findingTitle,photoUrl,emptyAction,type Audit,type IpoeTemplate} from "../../ipoe-model";

const W=612,H=792,M=38;
const dark=rgb(.10,.12,.15),red=rgb(.70,.08,.15),green=rgb(.12,.38,.23),muted=rgb(.36,.40,.45),white=rgb(1,1,1),line=rgb(.85,.87,.89),pale=rgb(.95,.96,.97);
function safe(font:PDFFont,value:string){return Array.from(value.replace(/\r/g,"").replace(/\t/g," ")).map(c=>{if(c==="\n")return c;try{font.encodeText(c);return c;}catch{return c.normalize("NFKD").replace(/[^\x20-\x7e]/g,"")||"?";}}).join("");}
function wrap(font:PDFFont,value:string,width:number,size:number){
 const result:string[]=[];
 for(const para of safe(font,value).split("\n")){
  let row="";
  for(const word of para.split(/\s+/)){
   if(!word)continue;
   if(font.widthOfTextAtSize(word,size)>width){if(row){result.push(row);row="";}for(const c of word){if(row&&font.widthOfTextAtSize(row+c,size)>width){result.push(row);row="";}row+=c;}}
   else if(row&&font.widthOfTextAtSize(row+" "+word,size)>width){result.push(row);row=word;}else row+=(row?" ":"")+word;
  }result.push(row);
 }return result;
}
const pc=(n:number|null)=>n===null?"Not scored":n.toFixed(1)+"%";
export async function buildIpoePdf(audit:Audit,template:IpoeTemplate,onProgress?:(n:number,total:number)=>void){
 if(!audit.submittedAt)throw Error("Submit the audit before preparing its scorecard.");
 const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold),st=stats(audit,template);
 doc.setTitle("I.P.O.E. | "+accountName(audit.account));doc.setAuthor("StadiumOps");doc.setSubject(audit.period);
 let page:PDFPage,y=0;
 const txt=(v:string,x:number,top:number,size=11,f=font,c=dark)=>page.drawText(safe(f,v),{x,y:H-top-size,size,font:f,color:c});
 function newPage(){page=doc.addPage([W,H]);page.drawRectangle({x:0,y:H-68,width:W,height:68,color:dark});page.drawRectangle({x:0,y:H-70,width:W,height:2,color:red});txt("STADIUM",M,17,20,bold,white);txt("OPS",M+94,17,20,bold,rgb(1,.27,.32));txt("REGIONAL LEADERSHIP",M,44,9,bold,rgb(.80,.83,.85));txt("I.P.O.E.  /  AUDIT SCORECARD",W-M-173,32,10,bold,white);y=90;}
 function ensure(h:number){if(y+h>H-56)newPage();}
 function p(v:string,size=11,f=font,c=dark,x=M,width=W-2*M,space=4){for(const r of wrap(f,v,width,size)){ensure(size+space);txt(r,x,y,size,f,c);y+=size+space;}}
 function rule(){ensure(13);y+=5;page.drawLine({start:{x:M,y:H-y},end:{x:W-M,y:H-y},thickness:.7,color:line});y+=8;}
 function heading(v:string){ensure(42);y+=8;p(v,16,bold,dark);y+=4;}
 function field(label:string,value:string){if(value)p(label+": "+value,10,font,dark,M+8,W-2*M-16,4);}
 async function photo(key:string){if(!audit.answers[key]?.photo)return;const response=await fetch(photoUrl(audit,key),{cache:"no-store"});if(!response.ok)throw Error("A saved evidence photo could not be loaded. Unlock Regional Leadership Corner and retry.");const image=await doc.embedJpg(await response.arrayBuffer());const scale=Math.min(240/image.width,150/image.height);ensure(image.height*scale+20);page.drawImage(image,{x:M+8,y:H-y-image.height*scale,width:image.width*scale,height:image.height*scale});y+=image.height*scale+13;}
 newPage();p("I.P.O.E. Culinary Walkthrough",25,bold);p(accountName(audit.account),16,bold);p(audit.period,13,font,muted);p("Audit date: "+dateLabel(audit.auditDate)+"  |  Reviewer: "+audit.reviewer,11);p("Submitted: "+stamp(audit.submittedAt)+"  |  Report: "+stamp(new Date().toISOString()),10,font,muted);y+=7;
 const metrics=[["WEIGHTED SCORE",pc(st.score)],["HARD GATE STATUS",st.gate],["OPEN FINDINGS",String(st.open)]],mw=(W-2*M-16)/3;
 metrics.forEach(([l,v],i)=>{const x=M+i*(mw+8);page.drawRectangle({x,y:H-y-53,width:mw,height:53,color:pale,borderColor:line,borderWidth:.7});txt(l,x+9,y+8,9,bold,muted);txt(v,x+9,y+24,20,bold,i===1&&st.gate==="RED"?red:dark);});y+=64;
 p("Standard status: "+st.status+"  |  "+st.yes+" Yes · "+st.no+" No · "+st.done+"/"+st.total+" measures scored",11,bold,st.status==="RED"?red:dark);
 p("A failed hard gate overrides the weighted score. The standard is complete only when all measures are Yes and every gate passes.",10,font,muted);
 heading("Pillar Scorecard");
 for(const pillar of st.pillars){ensure(34);txt(pillar.name,M,y,11,bold);txt(Math.round(pillar.weight*100)+"% weight / "+pillar.yes+" of "+pillar.total,M+335,y,10,font,muted);txt(pc(pillar.score),W-M-47,y,11,bold);y+=16;page.drawRectangle({x:M,y:H-y-5,width:W-2*M,height:5,color:line});page.drawRectangle({x:M,y:H-y-5,width:(W-2*M)*(pillar.score||0)/100,height:5,color:red});y+=16;}
 heading("Hard Gate Results");for(const g of template.gates){ensure(37);p(g.title+" — "+(audit.answers[g.id]?.completion==="Yes"?"FAILED":"PASS"),11,bold,audit.answers[g.id]?.completion==="Yes"?red:green);field("Observed location",audit.answers[g.id]?.location||"");field("Evidence / notes",audit.answers[g.id]?.notes||"");}
 if(audit.overallNotes){heading("Overall Evidence / Decision");p(audit.overallNotes);}
 newPage();heading("Detailed Audit Checklist");
 let done=0;const total=template.checks.length+template.gates.length;
 for(const g of template.gates){ensure(65);p("HARD GATE · "+g.question,12,bold);p("Response: "+audit.answers[g.id]?.completion+" · "+(audit.answers[g.id]?.completion==="Yes"?"FAILED":"PASS"),11,bold,audit.answers[g.id]?.completion==="Yes"?red:green);field("Observed location",audit.answers[g.id]?.location||"");field("Evidence / notes",audit.answers[g.id]?.notes||"");await photo(g.id);rule();onProgress?.(++done,total);}
 for(const pillar of template.pillars){heading(pillar.name+" · "+Math.round(pillar.weight*100)+"% weight");for(const c of template.checks.filter(c=>c.pillar===pillar.id)){const a=audit.answers[c.id];ensure(54);p(findingRef(c.id)+"  "+c.title,12,bold);p("Response: "+(a?.completion||"Not scored"),10,bold,a?.completion==="No"?red:green);field("Observed location",a?.location||"");field("Evidence / notes",a?.notes||"");await photo(c.id);rule();onProgress?.(++done,total);}}
 newPage();heading("Corrective Action Plan");
 p(st.findingKeys.length+" total findings · "+st.open+" open / in progress · "+st.closed+" closed",12,bold);if(!st.findingKeys.length)p("No corrective-action findings.");
 for(const key of st.findingKeys){const a=audit.actions[key]||emptyAction();ensure(75);p(findingRef(key)+"  "+findingTitle(key,template),13,bold);p("Status: "+a.status,11,bold,a.status==="Closed"?green:red);field("Location",audit.answers[key]?.location||"");field("Finding / risk",a.finding||audit.answers[key]?.notes||"Not entered");field("Corrective action",a.action||"Not assigned");field("Owner",a.owner||"Not assigned");field("Due date",a.dueDate?dateLabel(a.dueDate):"Not set");field("Evidence / link",a.evidence);field("Validation date",a.validationDate?dateLabel(a.validationDate):"");field("Verified by",a.verifiedBy);field("Follow-up notes",a.notes);field("Last updated",a.updatedAt?stamp(a.updatedAt):"");rule();}
 const pages=doc.getPages();pages.forEach((pg,i)=>{pg.drawLine({start:{x:M,y:38},end:{x:W-M,y:38},thickness:.7,color:line});pg.drawText("StadiumOps  |  "+auditRef(audit.id),{x:M,y:23,size:9,font,color:muted});pg.drawText("Page "+(i+1)+" of "+pages.length,{x:W-M-68,y:23,size:9,font,color:muted});});
 return new File([new Uint8Array(await doc.save())],"IPOE-"+accountName(audit.account).replace(/[^a-zA-Z0-9-]+/g,"-")+"-"+audit.auditDate+"-"+auditRef(audit.id)+".pdf",{type:"application/pdf"});
}
