export const MAINTENANCE_API = "/api/maintenance";
export const MAX_PHOTO_BYTES = 1_000_000;
// Used only to accept requests from previous versions of the form.
export const LEGACY_AREAS = ["Concessions", "Suites", "Clubs", "Catering", "Commissary Kitchen", "Warehouse", "Stewarding", "Press Box", "Other"];
export const EQUIPMENT = ["Combi oven", "Oven", "Fryer", "Grill / griddle", "Steamer", "Tilt skillet", "Refrigerator", "Freezer", "Walk-in cooler", "Walk-in freezer", "Hot box", "Dish machine", "Ice machine", "Sink / plumbing", "Electrical", "Other"];
export type Status = "open" | "fixed";
export type HistoricalStatus = Status | "progress";
export const LABELS: Record<Status,string> = {open:"Open",fixed:"Fixed"};
export const HISTORY_LABELS: Record<HistoricalStatus,string> = {...LABELS,progress:"Work started"};
export type WorkOrder = {
 id:string; location:string; equipment:string; description:string; createdAt:string;
 status:Status; photo:boolean; updates:{status:HistoricalStatus; at:string; by:string; note:string}[];
};
export const validId = (x:unknown):x is string => typeof x==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
export function day(iso:string) {
 const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(iso)).map(p=>[p.type,p.value]));
 return p.year+"-"+p.month+"-"+p.day;
}
export function stamp(iso:string) {
 return new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(iso))+" ET";
}
export const orderRef=(id:string)=>"WO-"+id.slice(0,8).toUpperCase();
export function duration(ms:number) {
 if(ms<3600000)return Math.max(0,Math.round(ms/60000))+"m";
 const h=Math.floor(ms/3600000),m=Math.round(ms%3600000/60000);
 return h>=24?Math.floor(h/24)+"d "+h%24+"h":(m===60?(h+1)+"h":h+"h "+m+"m");
}
export function summarize(rows:WorkOrder[]) {
 const counts={open:0,fixed:0};
 let resolutionMs=0;
 const locations=new Map<string,{total:number;open:number;fixed:number}>();
 for(const row of rows) {
  counts[row.status]++;
  const location=locations.get(row.location)??{total:0,open:0,fixed:0};
  location.total++;location[row.status]++;locations.set(row.location,location);
  if(row.status==="fixed") {const fixed=row.updates.findLast(u=>u.status==="fixed");if(fixed)resolutionMs+=Math.max(0,Date.parse(fixed.at)-Date.parse(row.createdAt));}
 }
 return {total:rows.length,...counts,percent:rows.length?Math.round(counts.fixed/rows.length*100):0,average:counts.fixed?duration(resolutionMs/counts.fixed):"—",locations:[...locations.entries()].sort(([a],[b])=>a.localeCompare(b))};
}
export function csv(rows:WorkOrder[]) {
 // Prevent spreadsheet formula injection, including whitespace/control-prefixed formulas.
 const cell=(value:unknown)=>{let s=String(value??"");if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return "\uFEFF"+[["Work order","Location","Equipment","Issue","Reported (ET)","Status","Fixed (ET)","Last updated by","Updates","Photo attached"],...rows.map(r=>[orderRef(r.id),r.location,r.equipment,r.description,stamp(r.createdAt),LABELS[r.status],r.updates.findLast(u=>u.status==="fixed")?.at?stamp(r.updates.findLast(u=>u.status==="fixed")!.at):"",r.updates.at(-1)?.by||"",r.updates.map(u=>stamp(u.at)+" "+HISTORY_LABELS[u.status]+(u.by?" by "+u.by:"")+(u.note?" — "+u.note:"")).join(" | "),r.photo?"Yes":"No"])].map(row=>row.map(cell).join(",")).join("\r\n");
}

