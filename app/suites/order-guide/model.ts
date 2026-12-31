export type Ingredient={name:string;amount:number;unit:string;display:string;used:string;note:string}
export type Detail={name:string;text:string;rows:string[][]}
export type MenuItem={id:string;name:string;ingredients:Ingredient[];details:Detail[]}
export type Pack={name:string;category:string;pack:string;purchaseUnit:string;capacity:Record<string,number>;assumption:string;sourceStatus:string}
export type Guide={items:MenuItem[];packs:Pack[]}
export type Orders=Record<string,number>
export type Purchase={name:string;category:string;amounts:Record<string,number>;used:string[];pack:string;buy:string;assumption:string;status:"ready"|"review"|"source-omitted"}
export const PER_ORDER=10;
export function validQty(x:unknown):number{const n=Number(x);return Number.isFinite(n)?Math.min(100000,Math.max(0,Math.floor(n))):0}
export const match=(s:string,q:string)=>s.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())
const fmt=(n:number)=>Number(n.toFixed(3)).toLocaleString("en-US",{maximumFractionDigits:3})
const fractions=["","⅛","¼","⅜","½","⅝","¾","⅞"];
function frac(n:number){let w=Math.floor(n),f=Math.round((n-w)*8);if(f===8){w++;f=0;}if(n>0&&w===0&&f===0)return fmt(n);return (w?String(w):"")+(fractions[f]||"")||"0"}
export function kitchen(n:number,u:string):string{
 if(u==="oz"){if(n>=16)return frac(n/16)+" lb";return frac(n)+" oz by weight"}
 if(u==="fl oz"){if(n>=128){const g=Math.floor(n/128);const q=(n-g*128)/32;return g+" gal"+(q>.001?" + "+frac(q)+" qt":"")}if(n>=32)return frac(n/32)+" qt";if(n>=8)return frac(n/8)+" cups";if(n>=.5)return frac(n*2)+" tbsp";return frac(n*6)+" tsp"}
 if(u==="each"||u==="loaf"||u==="package")return Math.ceil(n-1e-9)+" "+u;
 return fmt(n)+" "+u;
}
export function single(item:MenuItem,orders:number,buffer:number){return item.ingredients.map(r=>({...r,needed:r.amount*orders*(1+buffer/100),kitchen:orders===1&&buffer===0?r.display:kitchen(r.amount*orders*(1+buffer/100),r.unit)}))}
const singular=(unit:string)=>({cases:"case",containers:"container",wheels:"wheel",packs:"pack",bags:"bag",bottles:"bottle",jars:"jar",tubs:"tub",steaks:"steak",platters:"platter",lbs:"lb",loafs:"loaf",croissants:"croissant",baguettes:"baguette",pieces:"piece","half-sheet trays":"half-sheet tray",cans:"can",jugs:"jug"}[unit]||unit);
const plural=(unit:string)=>({case:"cases",container:"containers",wheel:"wheels",pack:"packs",bag:"bags",bottle:"bottles",jar:"jars",tub:"tubs",steak:"steaks",platter:"platters",lb:"lbs",loaf:"loafs",croissant:"croissants",baguette:"baguettes",piece:"pieces","half-sheet tray":"half-sheet trays",can:"cans",jug:"jugs"}[unit]||unit);
export function combined(data:Guide,orders:Orders,buffer:number):Purchase[]{
 const map=new Map<string,{amounts:Record<string,number>;used:Set<string>}>();
 for(const item of data.items){const count=validQty(orders[item.id]);if(!count)continue;
  for(const r of item.ingredients){if(!r.amount)continue;const a=map.get(r.name)||{amounts:{},used:new Set<string>()};a.amounts[r.unit]=(a.amounts[r.unit]||0)+r.amount*count*(1+buffer/100);a.used.add(item.name);map.set(r.name,a);}
 }
 const packs=new Map(data.packs.map(p=>[p.name,p]));
 const result:Purchase[]=[];
 for(const [name,a] of map){
  const p=packs.get(name);let buy="Review Source",status:Purchase["status"]="source-omitted",category="Source Recipe Items To Review";
  if(p){category=p.category;let ratio=0;let supported=!!p.purchaseUnit;
   for(const [unit,quantity] of Object.entries(a.amounts)){const cap=p.capacity[unit];if(!cap){supported=false;break;}ratio+=quantity/cap;}
   if(supported){const count=Math.ceil(ratio-1e-8);buy=count+" "+(count===1?singular(p.purchaseUnit):plural(p.purchaseUnit));status="ready";}
   else{buy=p.sourceStatus||"Conversion needed";status="review";}
  }
  result.push({name,category,amounts:a.amounts,used:[...a.used],pack:p?.pack||"Not in source combined purchasing export; verify whether already covered by another component.",buy,assumption:p?.assumption||"",status});
 }
 const categoryOrder=[...new Set(data.packs.map(p=>p.category)),"Source Recipe Items To Review"];
 return result.sort((a,b)=>categoryOrder.indexOf(a.category)-categoryOrder.indexOf(b.category)||a.name.localeCompare(b.name));
}
export function nachoWarning(items:MenuItem[],orders:Orders){const base=items.find(i=>i.name.startsWith("Loaded Nacho Bar — Base"));const extras=items.filter(i=>i.name.startsWith("Nacho Bar Add-on")).reduce((n,i)=>n+validQty(orders[i.id]),0);return extras>validQty(base?orders[base.id]:0)?"Nacho upgrades exceed the total base nacho orders. Enter all nacho bars in the base row before generating.":""}
export function csvText(rows:(string|number)[][]){return "\ufeff"+rows.map(r=>r.map(v=>{let s=String(v);if(typeof v==="string"&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(",")).join("\r\n")}
export function componentScale(source:string,text:string,factor:number,one:string){if(factor===1)return one;const m=text.match(/Showing ([\d.,]+) × original batch/);const a=source.match(/^([\d.]+)\s+(.+)$/);if(!m||!a)return one+" (per suite order)";const n=Number(m[1].replace(/,/g,""))*Number(a[1])*factor;if(!Number.isFinite(n))return one+" (per suite order)";return fmt(n)+" "+a[2];}
