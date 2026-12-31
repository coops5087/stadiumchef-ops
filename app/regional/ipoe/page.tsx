import {cookies} from "next/headers";
import {ArrowLeft,ClipboardCheck} from "lucide-react";
import {REGIONAL_AUTH_COOKIE,validRegionalSession} from "../../regional-auth";
import {ACTIVE_ACCOUNT} from "../../regional-types";
import {accountId,accountName} from "../../ipoe-model";
import {IPOE_TEMPLATE} from "../../ipoe-template";
import Unlock from "../unlock";
import IpoeWorkspace from "./workspace";
import s from "../regional.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"I.P.O.E. | StadiumOps",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{account?:string}>}){
 const query=(await searchParams).account,account=query===undefined?ACTIVE_ACCOUNT:query;
 const authorized=validRegionalSession((await cookies()).get(REGIONAL_AUTH_COOKIE)?.value);
 return <main className={s.shell}><div className={s.brand}><span>STADIUM <strong>OPS</strong></span></div>
   {!authorized?<><a className={s.back} href="/regional"><ArrowLeft size={18}/> Regional Leadership Corner</a><header className={s.hero}><span className={s.heroIcon}><ClipboardCheck size={30}/></span><div><h1>I.P.O.E.</h1><p>Regional Leadership</p></div></header><Unlock/></>:accountId(account)?<IpoeWorkspace account={account} name={accountName(account)} template={IPOE_TEMPLATE}/>:<><a className={s.back} href="/regional"><ArrowLeft size={18}/> Regional Leadership Corner</a><p className={s.empty}>I.P.O.E. is not available for this account yet.</p></>}
 </main>;
}
