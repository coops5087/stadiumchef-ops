import "server-only";
import { Conflict, getRecipes, saveRecipes } from "./store";
const obj=(v:any)=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const num=(v:any,min=0,max=1e9)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const str=(v:any,max=200)=>typeof v==="string"&&v.length<=max;
const key=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/&/g,"and").replace(/[^a-z0-9]+/g," ").trim();
const validName=(s:any)=>str(s,120)&&key(s).length>0&&!Object.getOwnPropertyNames(Object.prototype).includes(s.trim())&&s.trim()!=="prototype";
const source=(v:any)=>obj(v)&&(["S","P","R","G","H","N","F","T"].includes(v.s)&&str(v.i,120)||v.hand===1||validName(v.sub));
const units=["oz","lb","each","fl oz","tsp","Tbsp","cup","pint","quart","gallon","gram"];
const validRecipe=(r:any)=>obj(r)&&num(r.y,0.0001)&&str(String(r.yv),35)&&num(r.k,0,0)&&
  Array.isArray(r.ing)&&Array.isArray(r.rows)&&r.ing.length>0&&r.ing.length===r.rows.length&&r.rows.length<=150&&
  (r.price===null||num(r.price))&&r.um==="ea"&&r.comp===false&&
  r.rows.every((x:any)=>obj(x)&&str(x.t)&&str(String(x.q),35)&&units.includes(x.u)&&str(String(x.y),35)&&source(x.src)&&str(String(x.per),35)&&str(String(x.hp),35)&&str(x.by,5)&&str(x.note,500))&&
  r.ing.every((g:any)=>obj(g)&&str(g.n,250)&&str(g.p,250)&&num(g.q,0.000001)&&["wz","fz","ea"].includes(g.m)&&num(g.y,0.000001,100)&&
    ((g.hand!==undefined&&num(g.hand))||(validName(g.sub))||(obj(g.map)&&["S","P","R","G","H","N","F","T"].includes(g.map.s)&&str(g.map.i,120)&&num(g.map.u,0.000001)&&["L","C"].includes(g.map.b)&&str(g.map.n,500))));
export class Invalid extends Error{}
export async function mutate(body:any){
  if(!obj(body)||!str(body.version,100)||!["save","delete"].includes(body.op)||!validName(body.name))throw new Invalid("Invalid saved item request.");
  const current=await getRecipes();
  if(current.data.version!==body.version)throw new Conflict("The shared list changed. Refresh and try again.");
  const items=Object.assign(Object.create(null),current.data.items);
  const name=body.name.trim();
  if(body.op==="delete"){
    if(!items[name])throw new Invalid("That item no longer exists.");
    if(Object.entries(items).some(([k,r]:[string,any])=>k!==name&&r.ing.some((g:any)=>g.sub===name)))throw new Invalid("This item is used by another saved recipe. Remove the reference before deleting.");
    delete items[name];
  } else {
    const previous=body.previous||"";
    if(previous&&(!validName(previous)||!items[previous]))throw new Invalid("The item being edited no longer exists.");
    if(!validRecipe(body.recipe))throw new Invalid("Check the recipe name, ingredient amounts, yields, and price before saving.");
    const clash=Object.keys(items).find(k=>key(k)===key(name));
    if(clash&&clash!==previous)throw new Invalid("An item with this name already exists.");
    const r=body.recipe;
    // Store only the recognized schema. All totals are calculated with the original engine, never trusted as submitted.
    const recipe={al:[],tr:{},depts:["clubs","concessions","suites","catering"],um:"ea",comp:false,notes:"",y:r.y,yv:String(r.yv),k:0,price:r.price,
      ing:r.ing.map((g:any)=>({n:g.n,p:g.p,q:g.q,m:g.m,y:g.y,...(g.hand!==undefined?{hand:g.hand}:g.sub?{sub:g.sub}:{map:{s:g.map.s,i:g.map.i,u:g.map.u,b:g.map.b,n:g.map.n}})})),
      rows:r.rows.map((x:any)=>({t:x.t,q:String(x.q),u:x.u,y:String(x.y),src:x.src.hand===1?{hand:1}:x.src.sub?{sub:x.src.sub}:{s:x.src.s,i:x.src.i},per:String(x.per),by:x.by,hp:String(x.hp),note:x.note}))};
    if(previous&&previous!==name){
      for(const r of Object.values(items) as any[]){for(const g of r.ing){if(g.sub===previous)g.sub=g.n=name;}for(const row of r.rows){if(row.src?.sub===previous)row.src.sub=row.t=name;}}
      delete items[previous];
    }
    items[name]=recipe;
    if(Object.keys(items).length>1000)throw new Invalid("Saved item limit reached.");
    // Detect loops and missing referenced recipes without calling the costing engine.
    function visit(n:string,path:Set<string>){
      if(path.has(n)||path.size>50)throw new Invalid("Saved recipes cannot refer to each other in a loop.");
      if(!items[n])throw new Invalid("A referenced saved item no longer exists.");
      const next=new Set(path);next.add(n);
      for(const g of items[n].ing)if(g.sub)visit(g.sub,next);
    }
    visit(name,new Set());
  }
  return saveRecipes({version:body.version,items},current.etag);
}
