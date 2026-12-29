import { notFound } from "next/navigation";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { links, isLinkId, isProtectedLink } from "../../ops-link-config";
export const dynamic = "force-dynamic";
export const metadata = {title:"Management Access | Stadium Ops",robots:{index:false,follow:false}};
export default async function UnlockPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{error?:string}>}){
  const {id}=await params;
  if(!isLinkId(id)||!isProtectedLink(id))notFound();
  const item=links[id];
  const useNumericKeypad=id==="food-chef";
  const {error}=await searchParams;
  const back=id==="temp-review"?"/?section=food-safety":"/?section=suites";
  return <main className="ops-unlock-shell">
    <header className="ops-unlock-brand"><span>STADIUM</span><strong> OPS</strong></header>
    <a href={back} className="back-button persistent-back ops-unlock-back"><ArrowLeft size={18}/> BACK TO {id==="temp-review"?"FOOD SAFETY":"SUITES"}</a>
    <div className="ops-unlock-card">
      <div className="ops-tool-icon"><LockKeyhole size={30} strokeWidth={1.7}/></div>
      <h1>{item.title}</h1>
      <p>{useNumericKeypad?"Enter your Stadium Ops management PIN to open this tool.":"Enter the Stadium Ops management password to open this tool."}</p>
      <form action={"/api/hub/launch/"+id} method="post">
        <label htmlFor="management-password">{useNumericKeypad?"Management PIN":"Password"}</label>
        <input id="management-password" type="password" inputMode={useNumericKeypad?"numeric":undefined} name="password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} required maxLength={128} placeholder={useNumericKeypad?"••••":"Enter password"}/>
        {error==="incorrect"&&<p role="alert" className="ops-unlock-error">Incorrect password. Please try again.</p>}
        {error==="unavailable"&&<p role="alert" className="ops-unlock-error">This tool is temporarily unavailable. Contact your administrator.</p>}
        <button className="ops-launch" type="submit">Open app</button>
      </form>
    </div>
  </main>;
}
