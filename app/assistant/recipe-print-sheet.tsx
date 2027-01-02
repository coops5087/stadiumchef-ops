import type {ScaledRecipePrint} from "./model";
import s from "./assistant.module.css";

/** Print the selected response, not the conversation or other operational data. */
export default function RecipePrintSheet({recipe}:{recipe:ScaledRecipePrint}){
 const preparation=recipe.preparation.filter(line=>!/^Source shelf life:|^Source lists |^Follow your kitchen/.test(line));
 const storage=recipe.preparation.filter(line=>/^Source shelf life:|^Source lists |^Follow your kitchen/.test(line));
 return <section className={s.printSheet} aria-label="Printable scaled recipe">
  <header className={s.printHeader}>
   <div className={s.printBrand}>STADIUM <span>OPS</span></div>
   <div className={s.printDepartment}>Culinary Operations · Recipe Library</div>
  </header>
  <div className={s.printTitle}>
   <h1>{recipe.name}</h1>
   <div className={s.printYield}><span>Scaled Yield</span><strong>{recipe.yieldLabel}</strong></div>
  </div>
  <p className={s.printSource}>{recipe.source}</p>
  <h2>Ingredients</h2>
  <table className={s.printTable}>
   <thead><tr><th scope="col">Ingredient</th><th scope="col">Scaled Amount</th></tr></thead>
   <tbody>{recipe.ingredients.map(([name,amount],i)=><tr key={i}><td>{name}</td><td>{amount}</td></tr>)}</tbody>
  </table>
  {preparation.length>0&&<section className={s.printDetails}><h2>Preparation</h2><ol>{preparation.map((line,i)=><li key={i}>{line}</li>)}</ol></section>}
  {storage.length>0&&<section className={s.printDetails}><h2>Storage & Handling</h2>{storage.map((line,i)=><p key={i}>{line}</p>)}</section>}
  {recipe.notes&&<section className={s.printDetails}><h2>Recipe Notes</h2><p>{recipe.notes}</p></section>}
  <p className={s.printFootnote}>{recipe.scalingNote}</p>
 </section>;
}
