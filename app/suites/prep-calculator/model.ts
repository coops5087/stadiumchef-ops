export const TABS=["cold","hot","condiments","dessert"] as const;
export type Tab=typeof TABS[number];
export const TAB_NAMES:Record<Tab,string>={cold:"Cold Prep",hot:"Hot Prep",condiments:"Condiments Prep",dessert:"Dessert Prep"};
export type Orders=Record<number,number>;
type Part=[number,number,boolean?];
type Kind="int"|"weight"|"precise"|"decimal"|"volume"|"cups"|"text"|"paired"|"bowlVolume"|"gallonPull";
type Pack={size:number;unit:string;note?:string;omitPull?:boolean};
export type Line={kind:Kind;parts:Part[];unit?:string;label?:string;prefix?:string;suffix?:string;pack?:Pack};
export type RecipeRow={id:string;tab:Tab;name:string;lines:Line[]};
export type MenuItem={id:number;name:string};
export type PrepData={version:number;sourceDate:string;items:MenuItem[];rows:RecipeRow[];unmapped:number[];missing:string[];excluded:string[]};
export type PrepRow={id:string;name:string;tab:Tab;quantity:string[];sources:string[];hasOrders:boolean};
export type Plan={event:string;date:string;buffer:number;orders:Orders};
export type Completion={done:boolean;date:string;signature:string};
export const validQty=(x:unknown)=>{const n=Number(x);return Number.isFinite(n)&&n>=0?Math.min(9999,Math.floor(n)):0};
export const validBuffer=(x:unknown)=>[0,5,10].includes(Number(x))?Number(x):0;
const number=(n:number,d=0)=>n.toLocaleString("en-US",{maximumFractionDigits:d,useGrouping:true});
// Tolerance only removes floating-point artifacts on exact pack boundaries.
const ceil=(n:number,d=0)=>Math.max(0,Math.ceil(n*10**d-1e-9)/10**d);
const dec=(n:number,d=1)=>number(ceil(n,d),d);
const singular=(u:string,n:number)=>n===1?u:({"loaf":"loaves","each":"each","skillet":"skillets"}[u]||u+"s");
const count=(n:number,unit:string)=>{const v=ceil(n);return number(v)+" "+singular(unit,v)};
const vol=(n:number)=>n>=1?dec(n)+" gal":dec(n*4)+" qt";
const weight=(n:number)=>n>=1?dec(n)+" lb":dec(n*16)+" oz";
function format(line:Line,total:number,approx:boolean){
 const {kind,unit="",label="",prefix="",suffix="",pack}=line;
 let value="";
 switch(kind){
  case "text":return total>0?suffix:"";
  case "int":value=count(total,unit);break;
  case "weight":value=weight(total);break;
  case "precise":value=dec(total,2)+" "+unit;break;
  case "decimal":value=dec(total)+" "+unit;break;
  case "volume":value=vol(total);break;
  case "cups":value=total>=.25?vol(total):dec(total*16)+" cups";break;
  case "paired":value=count(total,unit)+(pack?" — "+(pack.omitPull?"":"pull ")+count(total/pack.size,pack.unit)+(pack.note?" ("+pack.note+")":""):"");break;
  case "bowlVolume":value=count(total,unit)+" — "+vol(total/(pack?.size||12.8));break;
  case "gallonPull":value=dec(total)+" gal — pull "+count(total,"× 1-gallon container");break;
 }
 return (label?label+": ":"")+prefix+(approx?"About ":"")+value+suffix;
}
export function calculate(data:PrepData,orders:Orders,buffer:number,showZero=false):PrepRow[]{
 const b=1+validBuffer(buffer)/100;
 const names=new Map(data.items.map(i=>[i.id,i.name]));
 return data.rows.flatMap(row=>{
  const sourceIds=new Set<number>(),activeIds=new Set<number>();
  const quantities:string[]=[];
  let any=false;
  for(const line of row.lines){
   let total=0,approx=false;
   for(const [id,rate,isApprox] of line.parts){
    sourceIds.add(id);
    const qty=validQty(orders[id]);
    if(qty>0){activeIds.add(id);total+=qty*rate*b;approx=approx||Boolean(isApprox);}
   }
   if(total>0)any=true;
   if(total>0||showZero){
    const q=format(line,total,approx||(!total&&line.parts.some(p=>p[2])));
    if(q)quantities.push(q);
   }
  }
  if(!showZero&&!any)return [];
  return [{id:row.id,tab:row.tab,name:row.name,quantity:quantities.length?quantities:["—"],sources:[...(any?activeIds:sourceIds)].map(id=>names.get(id)||"").filter(Boolean),hasOrders:any}];
 });
}
export const normalizePlan=(v:unknown):Plan=>{
 const p=v&&typeof v==="object"?v as Partial<Plan>:{};
 return {event:typeof p.event==="string"?p.event.slice(0,140):"",date:typeof p.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)?p.date:"",buffer:validBuffer(p.buffer),orders:Object.fromEntries(Object.entries(p.orders&&typeof p.orders==="object"?p.orders:{}).filter(([id])=>/^([1-9]|[1-5][0-9]|6[0-6])$/.test(id)).map(([id,q])=>[id,validQty(q)]))};
};
export function nachoWarning(data:PrepData,orders:Orders){
 const base=data.items.find(i=>i.name.startsWith("Loaded Nacho Bar"));
 const addOns=data.items.filter(i=>i.name.startsWith("Nacho Bar Add-on"));
 return base&&addOns.reduce((n,i)=>n+validQty(orders[i.id]),0)>validQty(orders[base.id])?"Nacho add-on orders exceed the base nacho orders. Include all nacho orders in the base row.":"";
}
export function rowSignature(plan:Plan,row:PrepRow){return JSON.stringify([plan.event.trim(),plan.date,plan.buffer,row.quantity,row.sources]);}
export function csvText(rows:(string|number)[][]){
 return "\uFEFF"+rows.map(row=>row.map(v=>{let t=String(v);if(/^[=+\-@\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';}).join(",")).join("\r\n");
}
