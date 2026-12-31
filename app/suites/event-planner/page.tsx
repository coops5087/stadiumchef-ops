import {gunzipSync} from "node:zlib";
import {cookies} from "next/headers";
import {ArrowLeft,ClipboardCheck} from "lucide-react";
import {PLANNER_AUTH_COOKIE,validPlannerSession} from "../../suites-event-planner-auth";
import {readPrepData} from "../../prep-calculator-store";
import {readOrderGuide} from "../../order-guide-store";
import {makeCatalog,type Mapping} from "./mapping";
import {Planner,Unlock} from "./workspace";
import s from "../prep-calculator/prep.module.css";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const metadata={title:"Suites Event Planner | StadiumOps",robots:{index:false,follow:false}};
export default async function Page(){
 const authorized=validPlannerSession((await cookies()).get(PLANNER_AUTH_COOKIE)?.value);
 let props:null|{catalog:ReturnType<typeof makeCatalog>;mapping:Mapping}=null;
 if(authorized){try{const prep=readPrepData(),order=await readOrderGuide(),mapping=JSON.parse(gunzipSync(Buffer.from(process.env.SUITES_SWEEP_MAPPING_V1||"","base64"),{maxOutputLength:50000}).toString("utf8"));if(prep&&order&&mapping&&Object.keys(mapping).length===90)props={catalog:makeCatalog(prep,order),mapping};}catch{/* never expose protected source errors */}}
 return <main className={s.shell}><header className={s.brand}><a href="/">STADIUM <span>OPS</span></a></header><div className={s.container}>
 <nav className={s.navigation}><a className={s.back} href="/?section=suites"><ArrowLeft size={18}/> Back To Suites</a></nav>
 <header className={s.hero}><span className={s.heroIcon}><ClipboardCheck size={29}/></span><div><h1>Suites Event Planner</h1><p>One Sweep · Prep & Purchasing</p></div></header>
 {!authorized?<Unlock/>:props?<Planner {...props}/>:<section className={s.panel}><h2>Reference Temporarily Unavailable</h2><p>Both protected calculators must be available to generate a plan. Refresh to try again.</p><a className={s.primary} href="/suites/event-planner">Refresh</a></section>}</div></main>
}
