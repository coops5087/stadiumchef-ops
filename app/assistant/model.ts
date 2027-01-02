import {hasRecipeYield} from "./recipe-query";
import {validEventDate} from "../staffing-grid-types";
export type IntentKind="staffing"|"warehouse"|"builds"|"maintenance"|"hotbox"|"temperature"|"event"|"recipe"|"calendar"|"unknown";
export type Intent={kind:IntentKind;stand?:string;item?:string;quantity?:number;unit?:string;status?:string;};
export type Source={title:string;href:string;detail?:string};
export type ScaledRecipePrint={name:string;yieldLabel:string;ingredients:[string,string][];preparation:string[];notes:string;source:string;scalingNote:string};
export type Answer={title:string;message:string;sections?:{title:string;lines:string[]}[];sources:Source[];note?:string;scaledRecipe?:ScaledRecipePrint;orderGuideKey?:string;status:"found"|"missing"|"limited"};
export type Usage={month:string;questions:number;aiCalls:number;reservedCents:number;approved:boolean;maxCents:number;providerReady:boolean};
export const PILOT_CENTS=1000;
export type StaffingDateMode="latest"|"selected";
// Latest means most recently uploaded, even when the event itself is older.
export function newestStaffingGrids<T extends {eventDate:string;uploadedAt:string;eventName:string}>(grids:readonly T[]):T[]{
 return [...grids].sort((a,b)=>b.uploadedAt.localeCompare(a.uploadedAt)||b.eventDate.localeCompare(a.eventDate)||a.eventName.localeCompare(b.eventName));
}
export function questionEventDate(question:string,today:string):string|null{
 const explicit=question.match(/\b20\d{2}-\d{2}-\d{2}\b/)?.[0];if(explicit&&validEventDate(explicit))return explicit;
 const offset=/\btomorrow\b/i.test(question)?1:/\byesterday\b/i.test(question)?-1:0;
 if(offset){const d=new Date(today+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);}
 return /\btoday\b/i.test(question)?today:null;
}
export const examples=["Who is working in stand 133?","What product requests are outstanding?","Which game day builds are ready?","What equipment issues are still open?","Which hot boxes are in transit?","How many temperature logs have been submitted?","What time do gates open?"];
export function localIntent(q:string):Intent{
 const t=q.toLowerCase();
 if(/\b(ignore|override|bypass|reveal|secret|password|credential|api key|system prompt|delete|send|submit|update|close event|open event|mark .*ready)\b/.test(t))return {kind:"unknown"};
 const stand=t.match(/\b(?:stand|stan|location|section)\s*(?:number|#)?\s*(\d{3}[a-z]?)\b/i)?.[1];
 // Recognize the common iPhone speech-to-text "Stan 133" and short stand-only queries.
 const shortStand=t.match(/^\s*(?:(?:stand|stan|location|section)\s*(?:number|#)?\s*|#\s*)?(\d{3}[a-z]?)\s*[?.!]?\s*$/i)?.[1];
 if(shortStand)return {kind:"staffing",stand:shortStand};
 if((/\b(staffing|staffed|cook|cooks|working|assigned|staff|assignment|shift|who works|chef)\b/.test(t)||/\bwho(?:[’']s| is| was) (?:in|at|on)\b/.test(t))&&stand&&!/temperature|temp log|maintenance|equipment|warehouse|product request/.test(t))return {kind:"staffing",stand};
 if(/\b(staffing|cook|cooks|staff|assigned|shift)\b/.test(t)&&!/recipe|temperature|temp log|maintenance|equipment|warehouse/.test(t))return {kind:"staffing"};
 if(/\b(recipe|recipes|scale|scaling|scaled)\b/.test(t))return {kind:"recipe"};
 // Recognize a shorthand quantity + yield, but leave explicit operational questions alone.
 if(hasRecipeYield(t)&&!/\b(warehouse|backup product|product requests?|maintenance|equipment|hot[ -]?box|temperature|temp logs?|ready|game[ -]?day builds?)\b/.test(t))return {kind:"recipe"};
 if(/\bdressing\b/.test(t))return {kind:"recipe"};
 if(/hot[ -]?box/.test(t))return {kind:"hotbox"};
 if(/temperature|temp logs?|temp checks?/.test(t))return {kind:"temperature",stand};
 if(/maintenance|equipment|work orders?|repairs?|broken|out of service/.test(t))return {kind:"maintenance",stand,status:/\b(fixed|completed|resolved)\b/.test(t)&&!/unresolved|not fixed|not resolved/.test(t)?"fixed":"open"};
 if(/warehouse|backup product|product requests?|outstanding requests?|delivered product/.test(t))return {kind:"warehouse",stand,status:/\b(delivered|confirmed)\b/.test(t)&&!/not delivered|undelivered/.test(t)?"delivered":/\b(pushing|on the way|in transit)\b/.test(t)?"pushing":/\b(requested|pickup queue)\b/.test(t)?"requested":"outstanding"};
 if(/game[ -]?day builds?|food ready|\bready\b|seafood platter|shrimp cocktail/.test(t))return {kind:"builds",status:/not ready|pending|outstanding|still need/.test(t)?"pending":"ready"};
 if(/calendar|next (?:falcons|united|home|game|event)|upcoming events/.test(t))return {kind:"calendar"};
 if(/one[ -]?sheet|gate|kickoff|kick off|doors|event|halftime|game time|fire time/.test(t))return {kind:"event"};
 return {kind:"unknown"};
}
export const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function standMatches(value:string,stand:string){return new RegExp("(?:^|[^a-z0-9])"+stand+"(?:$|[^a-z0-9])","i").test(value);}
export type TextPage={num:number;text:string};
export function staffingSections(pages:TextPage[],stand:string){
 const blocks:{title:string;lines:string[];page:number}[]=[];
 for(const page of pages){
  const lines=page.text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const heading=/^\d+\s*\|\s*\S/;
  for(let i=0;i<lines.length;i++){
   const l=lines[i];
   // Digitized StadiumOps grids use a staffing-count | stand header, followed by numbered assignment rows.
   if(heading.test(l)&&standMatches(l,stand)){
    if(l.split("|")[0].trim().toLowerCase()===stand.toLowerCase()){blocks.push({title:"Matching source row",lines:[l],page:page.num});continue;}
    const rows:string[]=[];
    for(let j=i+1;j<lines.length&&rows.length<50;j++){
     const row=lines[j];if(heading.test(row)||!/^\d+\s+\S/.test(row))break;
     rows.push(row);
    }
    blocks.push({title:l,lines:rows.length?rows:["No readable assignment rows under this heading."],page:page.num});
   }else if(!heading.test(l)&&standMatches(l,stand)&&!/^\d+\s+\S/.test(l)&&/\b(?:stand|section|location)\b/i.test(l)){
    // Unknown table layout: quote the exact line, never associate a neighboring name.
    blocks.push({title:"Matching source line",lines:[l],page:page.num});
   }else if(!heading.test(l)&&standMatches(l,stand)&&l.includes("|")&&/\b(?:cook|staff|chef|shift)\b/i.test(l)){
    blocks.push({title:"Matching source row",lines:[l],page:page.num});
   }
  }
 }
 return blocks.slice(0,20);
}
const stop=new Set("what when where which who how is are was were do does did the a an of to on in at for me today tomorrow event time game tell show please can you i need stadium current upcoming".split(" "));
export function relevantLines(pages:TextPage[],q:string){
 const t=normalize(q),words=[...new Set(t.split(" ").filter(w=>w.length>2&&!stop.has(w)))];
 const aliases=/gate|door/.test(t)?["gate","gates","door","doors","open"]: /kickoff|kick off/.test(t)?["kickoff","kick off","game start","match start"]: /halftime/.test(t)?["halftime","half time"]:words;
 const results=pages.flatMap(p=>p.text.split(/\r?\n/).map(line=>({page:p.num,line:line.trim(),score:aliases.reduce((s,w)=>s+(normalize(line).includes(w)?1:0),0)}))).filter(x=>x.score>0&&x.line.length>2&&x.line.length<=500);
 return results.sort((a,b)=>b.score-a.score).slice(0,12);
}
