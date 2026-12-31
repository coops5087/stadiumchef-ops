import {cookies} from "next/headers";
import {ArrowLeft,ClipboardCheck} from "lucide-react";
import {PREP_AUTH_COOKIE,validPrepSession} from "../../prep-calculator-auth";
import {readPrepData} from "../../prep-calculator-store";
import {PrepWorkspace,Unlock} from "./workspace";
import s from "./prep.module.css";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata={title:"Suites Prep Calculator | StadiumOps",robots:{index:false,follow:false}};
export default async function Page(){
 const authorized=validPrepSession((await cookies()).get(PREP_AUTH_COOKIE)?.value);
 const data=authorized?readPrepData():null;
 return <main className={s.shell}>
  <header className={s.brand}><a href="/">STADIUM <span>OPS</span></a></header>
  <div className={s.container}>
   <nav className={s.navigation}><a className={s.back} href="/?section=suites"><ArrowLeft size={18}/> Back To Suites</a></nav>
   <header className={s.hero}><span className={s.heroIcon}><ClipboardCheck size={29}/></span><div><h1>Suites Prep Calculator</h1><p>Event Production & Prep Sheets</p></div></header>
   {!authorized?<Unlock/>:data?<PrepWorkspace data={data}/>:<section className={s.panel}><h2>Reference Temporarily Unavailable</h2><p>The protected reference could not be loaded. Refresh to try again.</p><a href="/suites/prep-calculator" className={s.primary}>Refresh</a></section>}
  </div>
 </main>;
}
