import {combined,type Ingredient,type Guide,type Pack} from "../suites/order-guide/model";
import type {ScaledRecipePrint} from "./model";

export type RecipePurchaseRow={name:string;needed:string;buy:string;pack:string;category:string;status:"ready"|"review";basis:string;note?:string};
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
export function buildRecipeOrderGuide(recipe:ScaledRecipePrint,guide:Guide|null):RecipeOrderGuide{
 const rows:RecipePurchaseRow[]=[],groups=new Map<Pack,{ingredients:Ingredient[];needed:string[];names:Set<string>}>();
 const review=(name:string,needed:string,pack:Pack|null,note:string):RecipePurchaseRow=>({name,needed,buy:"Review",pack:pack?.pack||"Pack size not verified",category:pack?.category||"Items To Review",status:"review",basis:pack?"Suites Order Guide":"Recipe quantity only",note});
 for(const [name,needed] of recipe.ingredients){
  const direct=sourcePackaging(name,needed);
  if(direct){rows.push(direct);continue;}
  const pack=packMatch(name,guide?.packs??[]);
  if(!pack){rows.push(review(name,needed,null,guide?"No unambiguous matching purchase pack in the Suites Order Guide.":"Purchasing reference not installed."));continue;}
  const amounts=purchaseAmounts(needed);
  if(!amounts||!pack.purchaseUnit||amounts.some(a=>!Number.isFinite(pack.capacity[a.unit])||pack.capacity[a.unit]<=0)){
   rows.push(review(name,needed,pack,pack.sourceStatus||"The recipe and pack use different or unsupported units. Verify the conversion."));continue;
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
  if(!result||result.status!=="ready"){rows.push(review(pack.name,g.needed.join(" + "),pack,"Verify the purchase conversion."));continue;}
  rows.push({name:[...g.names].join(" / "),needed:g.needed.join(" + "),buy:result.buy,pack:result.pack,category:result.category,status:"ready",basis:"Suites Order Guide",note:result.assumption||undefined});
 }
 const categoryOrder=[...new Set(guide?.packs.map(p=>p.category)??[]),"Recipe Calculator Packs","Items To Review"];
 rows.sort((a,b)=>Number(a.status==="review")-Number(b.status==="review")||categoryOrder.indexOf(a.category)-categoryOrder.indexOf(b.category)||a.name.localeCompare(b.name));
 return {name:recipe.name,yieldLabel:recipe.yieldLabel,rows,source:recipe.source,scalingNote:recipe.scalingNote,catalogLoaded:!!guide};
}
