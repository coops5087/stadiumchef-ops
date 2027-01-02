import {ClipboardList,Printer,AlertCircle} from "lucide-react";
import type {RecipeOrderGuide} from "./recipe-order-guide";
import s from "./assistant.module.css";

export function RecipeOrderGuidePanel({guide,onPrint,disabled}:{guide:RecipeOrderGuide;onPrint:()=>void;disabled:boolean}){
 const ready=guide.rows.filter(row=>row.status==="ready").length;
 const review=guide.rows.length-ready;
 const categories=[...new Set(guide.rows.map(row=>row.category))];
 return <section className={s.recipeGuide} aria-label="Scaled recipe order guide">
  <header className={s.recipeGuideHeader}><ClipboardList size={24}/><div><h3>Order Guide</h3><p>{guide.name} · {guide.yieldLabel}</p></div></header>
  <div className={s.recipeGuideStats}><div><strong>{ready}</strong><span>Pack quantities</span></div><div><strong>{review}</strong><span>Require review</span></div></div>
  {!guide.catalogLoaded&&<p className={s.recipeGuideWarning}><AlertCircle size={16}/> Purchasing reference is unavailable. Recipe quantities are still listed for review.</p>}
  {categories.map(category=><section key={category} className={s.recipeGuideGroup}><h4>{category}</h4>{guide.rows.filter(row=>row.category===category).map((row,i)=><div className={s.recipeGuideRow} key={i}>
   <div className={s.recipeGuideDetails}><strong>{row.name}</strong><span>Recipe needs: {row.needed}</span><span>{row.pack}</span>{row.note&&<small>{row.note}</small>}</div>
   <div className={s.recipeGuideBuy} data-status={row.status}><small>Buy</small><b>{row.buy}</b><span>{row.basis}</span></div>
  </div>)}</section>)}
  <p className={s.recipeGuideNote}>{guide.scalingNote} Review purchasing assumptions and stock on hand. No order has been submitted.</p>
  <button type="button" className={s.printButton} disabled={disabled} onClick={onPrint}><Printer size={18}/> Print Order Guide</button>
 </section>;
}

export function RecipeOrderGuidePrintSheet({guide}:{guide:RecipeOrderGuide}){
 return <section className={s.printSheet} aria-label="Printable recipe order guide">
  <header className={s.printHeader}><div className={s.printBrand}>STADIUM <span>OPS</span></div><div className={s.printDepartment}>Culinary Operations · Order Guide</div></header>
  <div className={s.printTitle}><h1>{guide.name}</h1><div className={s.printYield}><span>Scaled Yield</span><strong>{guide.yieldLabel}</strong></div></div>
  <p className={s.printSource}>{guide.source} · Purchasing Reference</p>
  <h2>What To Buy</h2>
  <table className={s.printTable+" "+s.printOrderTable}><thead><tr><th scope="col">Ingredient</th><th scope="col">Recipe Needs</th><th scope="col">Buy / Pack</th></tr></thead><tbody>
   {guide.rows.map((row,i)=><tr key={i}><td><strong>{row.name}</strong><small>{row.category}</small></td><td>{row.needed}</td><td><strong>{row.buy}</strong><small>{row.pack}</small><small>{row.basis}</small>{row.note&&<small>{row.note}</small>}</td></tr>)}
  </tbody></table>
  <p className={s.printFootnote}>{guide.scalingNote} Review purchasing assumptions and stock on hand. No order has been submitted.{!guide.catalogLoaded?" Purchasing reference unavailable.":""}</p>
 </section>;
}
