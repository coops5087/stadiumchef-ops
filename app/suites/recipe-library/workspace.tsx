"use client";
import {useState,useMemo,type FormEvent} from "react";
import {LockKeyhole,UnlockKeyhole,BookOpen,ChevronRight,ChevronDown,Search,X,ArrowLeft,Printer,ExternalLink,CookingPot,Utensils,Salad,CakeSlice,ShieldCheck,CheckCircle2,AlertCircle} from "lucide-react";
import {CATEGORIES,ORIGINAL_CALCULATOR,calculate,matching,outputLabel,type Category,type Recipe} from "./model";
import s from "./recipe.module.css";
const API="/api/suites/recipe-library";
async function auth(action:string,pin?:string){
 const response=await fetch(API+"/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,pin}),cache:"no-store"});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(body.error||"Unable To Continue");
}
export function Unlock(){
 const [pin,setPin]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||pin.length!==4)return;setBusy(true);setError("");
  try{await auth("login",pin);window.location.reload();}
  catch(e){setError(e instanceof Error?e.message:"Unable to unlock.");setPin("");setBusy(false);}
 }
 return <section className={s.lockPanel}><span className={s.lockIcon}><LockKeyhole size={34}/></span><h2>Management PIN</h2><p>Enter Your Management PIN To Open The Protected Recipe Library.</p>
  <form onSubmit={submit} className={s.form}><label htmlFor="recipe-pin">Four-Digit PIN</label><input id="recipe-pin" className={s.pin} type="password" inputMode="numeric" autoComplete="current-password" maxLength={4} pattern="[0-9]{4}" placeholder="••••" value={pin} disabled={busy} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} required/>{error&&<p role="alert" className={s.error}>{error}</p>}<button className={s.primary} disabled={busy||pin.length!==4}><UnlockKeyhole size={20}/>{busy?"Unlocking…":"Unlock Recipe Library"}</button></form>
 </section>;
}
export function ImportLibrary(){
 const [value,setValue]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||!value.trim())return;setBusy(true);setError("");
  try{const res=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json"},body:value,cache:"no-store"});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||"Unable to import");setValue("");window.location.reload();}
  catch(e){setError(e instanceof Error?e.message:"Import failed.");setBusy(false);}
 }
 return <section className={s.panel}><h2>Install Protected Test Library</h2><p>One-time import of the 49 source recipes. This will not replace an installed library.</p><form onSubmit={submit} className={s.form}><label htmlFor="recipe-import">Recipe Data (JSON)</label><textarea id="recipe-import" value={value} onChange={e=>setValue(e.target.value)} rows={5} required spellCheck={false}/>{error&&<p role="alert" className={s.error}>{error}</p>}<button className={s.primary} disabled={busy||!value.trim()}>{busy?"Installing…":"Install Recipe Library"}</button></form></section>;
}
const icons={Condiments:Utensils,"Hot Food":CookingPot,"Cold Food":Salad,Desserts:CakeSlice};
export function RecipeLibrary({recipes}:{recipes:Recipe[]}){
 const [query,setQuery]=useState(""),[category,setCategory]=useState<Category|null>(null),[selected,setSelected]=useState<Recipe|null>(null);
 const [locking,setLocking]=useState(false),[lockError,setLockError]=useState("");
 const visible=useMemo(()=>recipes.filter(r=>(category===null||r.category===category)&&matching(r,query)),[recipes,category,query]);
 const searching=query.trim().length>0;
 function selectRecipe(r:Recipe){setSelected(r);window.scrollTo({top:0,behavior:"instant"});}
 function back(){setSelected(null);window.scrollTo({top:0,behavior:"instant"});}
 async function lock(){setLocking(true);setLockError("");try{await auth("logout");window.location.replace("/suites/recipe-library");}catch{setLockError("Unable to lock. Try again.");setLocking(false);}}
 return <><div className={s.statusBar}><span><ShieldCheck size={16}/> Protected Test Library</span><button onClick={lock} disabled={locking}><LockKeyhole size={16}/>{locking?"Locking…":"Lock Library"}</button></div>{lockError&&<p className={s.error}>{lockError}</p>}
  {selected?<Detail key={selected.name} recipe={selected} back={back}/>:<>
   <div className={s.overview}><div><strong>{recipes.length}</strong> Recipes</div><span>4 Categories</span></div>
   <label className={s.searchLabel} htmlFor="recipe-search">Find A Recipe</label>
   <div className={s.search}><Search size={21}/><input id="recipe-search" type="search" autoComplete="off" placeholder="Search Recipes Or Ingredients" value={query} onChange={e=>{setQuery(e.target.value);if(e.target.value.trim())setCategory(null);}}/>{query&&<button onClick={()=>setQuery("")} aria-label="Clear Search"><X size={20}/></button>}</div>
   <div className={s.categoryControls} aria-label="Recipe Categories">
   {CATEGORIES.map(c=>{const Icon=icons[c];return <button key={c} className={s.category} aria-pressed={category===c} data-ops-tap-nav="" onClick={()=>setCategory(category===c?null:c)}><Icon size={22}/><span>{c}<small>{recipes.filter(r=>r.category===c).length} {recipes.filter(r=>r.category===c).length===1?"Recipe":"Recipes"}</small></span>{category===c?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>;})}
   </div>
   <div className={s.listTitle}><h2>{searching?"Search Results":category||"All Recipes"}</h2><span>{visible.length} {visible.length===1?"Recipe":"Recipes"}</span></div>
   {visible.length===0?<section className={s.panel}><Search size={24}/><h2>No Matching Recipes</h2><p>Try another recipe name or ingredient.</p></section>:<div className={s.list}>{visible.map(r=><button key={r.name} onClick={()=>selectRecipe(r)} className={s.recipeRow} data-ops-tap-nav=""><span className={s.recipeIcon}><BookOpen size={20}/></span><span><strong>{r.name}</strong><small>{r.category}</small></span><ChevronRight size={20}/></button>)}</div>}
  </>}
 </>;
}
function Detail({recipe,back}:{recipe:Recipe;back:()=>void}){
 const [qty,setQty]=useState("1"),[unit,setUnit]=useState(recipe.d);
 const quantity=Number(qty);
 const valid=qty.trim()!==""&&Number.isFinite(quantity)&&quantity>=.01&&quantity<=10000;
 const result=valid?calculate(recipe,quantity,unit):null;
 const estimated=recipe.b.includes("Estimated yield");
 const method=recipe.m.split("\n").filter(Boolean);
 return <section className={s.detail}>
  <button className={s.back} onClick={back}><ArrowLeft size={18}/> All Recipes</button>
  <div className={s.recipeTitle}><span>{recipe.category}</span><h2>{recipe.name}</h2></div>
  {estimated&&<div className={s.notice}><AlertCircle size={18}/> Source Yield Is Estimated. Review Recipe Notes.</div>}
  <section className={s.batchPanel}><h3>Scale Recipe</h3><div className={s.batchGrid}><label>Quantity<input aria-label="Quantity" type="number" min=".01" max="10000" step="any" inputMode="decimal" value={qty} onChange={e=>setQty(e.target.value)}/></label><label>Unit<select aria-label="Unit" value={unit} onChange={e=>setUnit(e.target.value)}>{recipe.u.map(u=><option key={u} value={u}>{u}</option>)}</select></label></div>
  <div className={s.shortcuts}>{[1,2,5,10,25,50,100].map(n=><button type="button" key={n} aria-pressed={quantity===n&&unit===recipe.d} onClick={()=>{setQty(String(n));setUnit(recipe.d);}}>{n}</button>)}</div>
  {result?<div className={s.yield}><span>Target Batch</span><strong>{outputLabel(quantity,unit)}</strong></div>:<p className={s.error}>Enter a quantity between 0.01 and 10,000.</p>}
  </section>
  {result&&<><p className={result.exact?s.verified:s.notice}>{result.exact?<CheckCircle2 size={17}/>:<AlertCircle size={18}/>} {result.exact?"Matches A Captured Source Calculation.":"TEST ESTIMATE — Custom scaling reconstructed from rounded source results. Verify in the original calculator before production."}</p>
  <section className={s.ingredients}><header><h3>Ingredients</h3><span>Amount To Use</span></header><div className={s.table}>{result.rows.map(([name,amount],i)=><div className={s.ingredient} key={i}><span>{name}</span><strong>{amount}</strong></div>)}</div></section>
  <section className={s.method}><h3>Preparation</h3><ol>{method.filter(line=>!/^Source shelf life:|^Source lists |^Follow your kitchen/.test(line)).map((step,i)=><li key={i}>{step}</li>)}</ol>{method.filter(line=>/^Source shelf life:|^Source lists |^Follow your kitchen/.test(line)).map((line,i)=><p className={s.storage} key={i}>{line}</p>)}</section>
  {recipe.n&&<details className={s.notes}><summary>Recipe Notes <ChevronDown size={19}/></summary><p>{recipe.n}</p></details>}
  <p className={s.printOnly}>{recipe.n}</p>
  <button type="button" className={s.primary} onClick={()=>window.print()}><Printer size={20}/>Print Recipe</button></>}
  <a className={s.source} href={ORIGINAL_CALCULATOR} target="_blank" rel="noopener noreferrer"><ExternalLink size={18}/> Original Recipe Calculator <ChevronRight size={18}/></a><p className={s.footnote}>Protected test collection. Use the original calculator to verify custom batches. Original calculator may request its own password.</p>
 </section>;
}
