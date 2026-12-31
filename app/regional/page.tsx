import {cookies} from "next/headers";
import {REGIONAL_AUTH_COOKIE,validRegionalSession} from "../regional-auth";
import RegionalWorkspace from "./workspace";
import Unlock from "./unlock";
import {Globe2,ArrowLeft} from "lucide-react";
import s from "./regional.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Regional Leadership Corner | StadiumOps",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{account?:string}>}){
 const initialAccount=(await searchParams).account;
 const authorized=validRegionalSession((await cookies()).get(REGIONAL_AUTH_COOKIE)?.value);
 return <main className={s.shell}>
   <div className={s.brand}><span>STADIUM <strong>OPS</strong></span></div>
   {authorized?<RegionalWorkspace initialAccount={initialAccount}/>:<><a className={s.back} href="/"><ArrowLeft size={18}/> Back To Dashboard</a><header className={s.hero}><span className={s.heroIcon}><Globe2 size={30}/></span><div><h1>Regional Leadership Corner</h1><p>Account Tools</p></div></header><Unlock/></>}
 </main>;
}
