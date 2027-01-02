import {combined,type Ingredient,type Guide,type Pack} from "../suites/order-guide/model";
import type {ScaledRecipePrint} from "./model";

export type RecipePurchaseRow={name:string;needed:string;buy:string;pack:string;category:string;status:"ready"|"estimated";basis:string;note?:string};
export type RecipeOrderGuide={name:string;yieldLabel:string;rows:RecipePurchaseRow[];source:string;scalingNote:string;catalogLoaded:boolean};

const fractionValues:Record<string,number>={"⅛":1/8,"¼":1/4,"⅜":3/8,"½":1/2,"⅝":5/8,"¾":3/4,"⅞":7/8,"⅓":1/3,"⅔":2/3};
const amountPattern="(?:\\d+(?:,\\d{3})*(?:\\.\\d+)?(?:\\s*[⅛¼⅜½⅝¾⅞⅓⅔]|\\s+\\d+\\/\\d+)?|\\d+\\/\\d+|[⅛¼⅜½⅝¾⅞⅓⅔]|\\.\\d+)";
function quantity(raw:string):number|null{
 const s=raw.trim().replace(/,/g,"");
 const f=s.match(/^(\d*(?:\.\d+)?)\s*([⅛¼⅜½⅝¾⅞⅓⅔])$/);
 const mixed=s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
 const v=f?Number(f[1]||0)+fractionValues[f[2]]:mixed?Number(mixed[1]||0)+Number(mixed[2])/Number(mixed[3]):Number(s);
 return Number.isFinite(v)&&v>=0?v:null;
}
const factors:Record<string,readonly [string,number]>={
 gallon:["fl oz",128],gallons:["fl oz",128],gal:["fl oz",128],gals:["fl oz",128],
 quart:["fl oz",32],quarts:["fl oz",32],qt:["fl oz",32],qts:["fl oz",32],
 pint:["fl oz",16],pints:["fl oz",16],pt:["fl oz",16],pts:["fl oz",16],
 cup:["fl oz",8],cups:["fl oz",8],tbsp:["fl oz",.5],tablespoon:["fl oz",.5],tablespoons:["fl oz",.5],
 tsp:["fl oz",1/6],teaspoon:["fl oz",1/6],teaspoons:["fl oz",1/6],"fl oz":["fl oz",1],"fluid ounces":["fl oz",1],"fluid ounce":["fl oz",1],
 lb:["oz",16],lbs:["oz",16],pound:["oz",16],pounds:["oz",16],"oz by weight":["oz",1],"ounces by weight":["oz",1],"ounce by weight":["oz",1],
 each:["each",1],loaf:["loaf",1],loaves:["loaf",1],package:["package",1],packages:["package",1],piece:["piece",1],pieces:["piece",1],
};
export function purchaseAmounts(display:string):{unit:string;amount:number}[]|null{
 const parts=display.replace(/^About\s+/i,"").replace(/\s*\(rounded up\)\s*$/i,"").split(/\s*\+\s*/);
 const results:{unit:string;amount:number}[]=[];
 for(const text of parts){
  const m=text.trim().match(new RegExp("^("+amountPattern+")\\s+(.+)$","i"));if(!m)return null;
  const n=quantity(m[1]),factor=factors[m[2].trim().toLowerCase()];
  // Plain "oz" is ambiguous in a recipe; never treat it as weight or volume without a defined conversion.
  if(n===null||!factor||!Number.isFinite(n*factor[1])||n<=0)return null;
  results.push({unit:factor[0],amount:n*factor[1]});
 }
 if(new Set(results.map(r=>r.unit)).size!==1)return null;
 return results;
}
const normalize=(s:string)=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
const aliases:Record<string,string>={"mayo":"mayonnaise","evoo":"extra virgin olive oil","worcestershire":"worcestershire sauce","dijon":"dijon mustard"};
const plurals:Record<string,string>={eggs:"egg",lemons:"lemon",limes:"lime",onions:"onion",tomatoes:"tomato",potatoes:"potato",carrots:"carrot",cucumbers:"cucumber",peppers:"pepper",anchovies:"anchovy",shallots:"shallot",cloves:"clove",loaves:"loaf",buns:"bun"};
const canonical=(s:string)=>{const clean=normalize(s);return (aliases[clean]??clean).split(" ").map(t=>plurals[t]??t).join(" ");};
function packMatch(name:string,packs:Pack[]){
 const exact=packs.filter(p=>normalize(p.name)===normalize(name));if(exact.length===1)return exact[0];if(exact.length>1)return null;
 const candidates=packs.filter(p=>canonical(p.name)===canonical(name));return candidates.length===1?candidates[0]:null;
}
function sourcePackaging(name:string,needed:string):RecipePurchaseRow|null{
 const cases=needed.match(/^([\d,]+) cases? to pull \(([^)]+)\)\s*—\s*use\s+(.+)$/i);
 const cans=needed.match(/^([\d,]+) cans? \(([^)]+)\)$/i);
 const jars=needed.match(/^[\d,.]+\s*×\s*(\d+) oz jars? \(open (\d+)\)$/i);
 const make=(raw:string,unit:string,pack:string):RecipePurchaseRow|null=>{
  const n=quantity(raw);if(n===null||!Number.isSafeInteger(n)||n<=0)return null;
  return {name,needed,buy:n.toLocaleString("en-US")+" "+unit+(n===1?"":"s"),pack,category:"Recipe Calculator Packs",status:"ready",basis:"Recipe calculator pack count"};
 };
 if(cases)return make(cases[1],"case",cases[2]);
 if(cans)return make(cans[1],"can",cans[2]);
 if(jars)return make(jars[2],"jar",jars[1]+" oz jar");
 return null;
}
// Demo fallback: round up the recipe's own measurement. Never assign an
// invented vendor pack size or turn an ambiguous ounce into weight/volume.
const unitLabels:Record<string,readonly [string,string]>={
 gallon:["gallon","gallons"],gallons:["gallon","gallons"],gal:["gallon","gallons"],gals:["gallon","gallons"],
 quart:["quart","quarts"],quarts:["quart","quarts"],qt:["quart","quarts"],qts:["quart","quarts"],
 pint:["pint","pints"],pints:["pint","pints"],pt:["pint","pints"],pts:["pint","pints"],
 cup:["cup","cups"],cups:["cup","cups"],
 tbsp:["tbsp","tbsp"],tablespoon:["tbsp","tbsp"],tablespoons:["tbsp","tbsp"],
 tsp:["tsp","tsp"],teaspoon:["tsp","tsp"],teaspoons:["tsp","tsp"],
 "fl oz":["fl oz","fl oz"],"fluid ounces":["fl oz","fl oz"],"fluid ounce":["fl oz","fl oz"],
 lb:["lb","lbs"],lbs:["lb","lbs"],pound:["lb","lbs"],pounds:["lb","lbs"],
 oz:["oz","oz"],ounce:["oz","oz"],ounces:["oz","oz"],"oz by weight":["oz by weight","oz by weight"],"ounces by weight":["oz by weight","oz by weight"],"ounce by weight":["oz by weight","oz by weight"],
 each:["each","each"],piece:["piece","pieces"],pieces:["piece","pieces"],loaf:["loaf","loaves"],loaves:["loaf","loaves"],
 package:["package","packages"],packages:["package","packages"],pack:["pack","packs"],packs:["pack","packs"],
 jar:["jar","jars"],jars:["jar","jars"],can:["can","cans"],cans:["can","cans"],
 case:["case","cases"],cases:["case","cases"],bag:["bag","bags"],bags:["bag","bags"],bottle:["bottle","bottles"],bottles:["bottle","bottles"],
 pinch:["pinch","pinches"],pinches:["pinch","pinches"],clove:["clove","cloves"],cloves:["clove","cloves"],
 gram:["g","g"],grams:["g","g"],g:["g","g"],kg:["kg","kg"],ml:["mL","mL"],liter:["liter","liters"],liters:["liter","liters"],litre:["liter","liters"],litres:["liter","liters"],
};
const whole=(n:number,unit:readonly [string,string])=>{
 const rounded=n>0?Math.max(1,Math.ceil(n-1e-9)):0;
 return rounded.toLocaleString("en-US")+" "+unit[rounded===1?0:1];
};
export function estimatedPurchase(needed:string):string{
 const display=needed.trim().replace(/^About\s+/i,"").replace(/\s*\(rounded up\)\s*$/i,"");
 const m=display.match(new RegExp("^("+amountPattern+")\\s+(.+)$","i"));
 if(m){const n=quantity(m[1]),unit=unitLabels[m[2].trim().toLowerCase()];if(n!==null&&unit)return whole(n,unit);}
 const amounts=purchaseAmounts(display);
 if(amounts){
  const n=amounts.reduce((total,a)=>total+a.amount,0),u=amounts[0].unit;
  if(u==="fl oz"){const [div,label]=n>=128?[128,"gallon"]:n>=32?[32,"quart"]:n>=8?[8,"cup"]:n>=1?[1,"fl oz"]:n>=.5?[.5,"tbsp"]:[1/6,"tsp"];return whole(n/Number(div),unitLabels[String(label)]);}
  if(u==="oz")return n>=16?whole(n/16,unitLabels.lb):whole(n,unitLabels["oz by weight"]);
  if(unitLabels[u])return whole(n,unitLabels[u]);
 }
 // Keep source amounts for uncommon measures, including "to taste".
 // An absent source quantity cannot be filled in with a fictional amount.
 return !display||/verify in original calculator/i.test(display)?"Not specified":display;
}
export function buildRecipeOrderGuide(recipe:ScaledRecipePrint,guide:Guide|null):RecipeOrderGuide{
 const rows:RecipePurchaseRow[]=[],groups=new Map<Pack,{ingredients:Ingredient[];needed:string[];names:Set<string>}>();
 const estimate=(name:string,needed:string,pack:Pack|null):RecipePurchaseRow=>({name,needed:/verify in original calculator/i.test(needed)?"Not specified in recipe":needed,buy:estimatedPurchase(needed),pack:"Recipe quantity",category:pack?.category||"Recipe Quantities",status:"estimated",basis:"Demo estimate"});
 for(const [name,needed] of recipe.ingredients){
  const direct=sourcePackaging(name,needed);
  if(direct){rows.push(direct);continue;}
  const pack=packMatch(name,guide?.packs??[]);
  if(!pack){rows.push(estimate(name,needed,null));continue;}
  const amounts=purchaseAmounts(needed);
  if(!amounts||!pack.purchaseUnit||amounts.some(a=>!Number.isFinite(pack.capacity[a.unit])||pack.capacity[a.unit]<=0)){
   rows.push(estimate(name,needed,pack));continue;
  }
  const g=groups.get(pack)??{ingredients:[],needed:[],names:new Set<string>()};
  g.needed.push(needed);g.names.add(name);
  for(const a of amounts)g.ingredients.push({name:pack.name,amount:a.amount,unit:a.unit,display:needed,used:recipe.name,note:""});
  groups.set(pack,g);
 }
 for(const [pack,g] of groups){
  // Use the same established combined purchasing algorithm: round UP to
  // whole packs, preserve unit-specific capacities, and apply no extra buffer.
  const item={id:"scaled-batch",name:recipe.name,ingredients:g.ingredients,details:[]};
  const result=combined({items:[item],packs:[pack]},{"scaled-batch":1},0)[0];
  if(!result||result.status!=="ready"){rows.push(estimate(pack.name,g.needed.join(" + "),pack));continue;}
  rows.push({name:[...g.names].join(" / "),needed:g.needed.join(" + "),buy:result.buy,pack:result.pack,category:result.category,status:"ready",basis:"Suites Order Guide",note:result.assumption||undefined});
 }
 const categoryOrder=[...new Set(guide?.packs.map(p=>p.category)??[]),"Recipe Calculator Packs","Recipe Quantities"];
 rows.sort((a,b)=>categoryOrder.indexOf(a.category)-categoryOrder.indexOf(b.category)||a.name.localeCompare(b.name));
 return {name:recipe.name,yieldLabel:recipe.yieldLabel,rows,source:recipe.source,scalingNote:recipe.scalingNote,catalogLoaded:!!guide};
}
