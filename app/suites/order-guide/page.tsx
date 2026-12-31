import {cookies} from "next/headers";
import {ArrowLeft,ClipboardList} from "lucide-react";
import {ORDER_AUTH_COOKIE,validOrderSession} from "../../order-guide-auth";
import {readOrderGuide} from "../../order-guide-store";
import {OrderGuide,Unlock,ImportGuide} from "./workspace";
import s from "./order.module.css";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata={title:"Suites Order Guide | StadiumOps",robots:{index:false,follow:false}};
export default async function Page(){
 const authorized=validOrderSession((await cookies()).get(ORDER_AUTH_COOKIE)?.value);
 let data=null,failed=false;
 if(authorized){try{data=await readOrderGuide();}catch{failed=true;}}
 return <main className={s.shell}>
  <header className={s.brand}><a href="/">STADIUM <span>OPS</span></a></header>
  <div className={s.container}>
   <div className={s.navigation}><a className={s.back} href="/?section=suites"><ArrowLeft size={18}/> Back To Suites</a></div>
   <header className={s.hero}><span className={s.heroIcon}><ClipboardList size={29}/></span><div><h1>Suites Order Guide</h1><p>Production & Purchasing</p></div></header>
   {!authorized?<Unlock/>:failed?<section className={s.panel}><h2>Guide Temporarily Unavailable</h2><p>Please refresh to try again.</p><a href="/suites/order-guide" className={s.primary}>Refresh Guide</a></section>:data?<OrderGuide data={data}/>:<ImportGuide/>}
  </div>
 </main>;
}
