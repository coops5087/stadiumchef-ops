import {cookies} from "next/headers";
import {ArrowLeft,BookOpen} from "lucide-react";
import {RECIPE_AUTH_COOKIE,validRecipeSession} from "../../recipe-library-auth";
import {readRecipeLibrary} from "../../recipe-library-store";
import {RecipeLibrary,Unlock,ImportLibrary} from "./workspace";
import s from "./recipe.module.css";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata={title:"Recipe Library | StadiumOps",robots:{index:false,follow:false}};
export default async function Page(){
 const authorized=validRecipeSession((await cookies()).get(RECIPE_AUTH_COOKIE)?.value);
 let data=null,failed=false;
 if(authorized){try{data=await readRecipeLibrary();}catch{failed=true;}}
 return <main className={s.shell}>
  <header className={s.brand}><a href="/">STADIUM <span>OPS</span></a></header>
  <div className={s.container}>
   <div className={s.navigation}><a className={s.back} href="/?section=suites"><ArrowLeft size={18}/> Back To Suites</a></div>
   <header className={s.hero}><span className={s.heroIcon}><BookOpen size={29}/></span><div><h1>Recipe Library</h1><p>Suites Culinary Recipes</p></div></header>
   {!authorized?<Unlock/>:failed?<section className={s.panel}><h2>Library Temporarily Unavailable</h2><p>Please refresh to try again.</p><a href="/suites/recipe-library" className={s.primary}>Refresh Library</a></section>:data?<RecipeLibrary recipes={data}/>:<ImportLibrary/>}
  </div>
 </main>;
}
