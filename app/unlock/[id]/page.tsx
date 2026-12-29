import { notFound } from "next/navigation";
import { ArrowLeft, LockKeyhole, UnlockKeyhole } from "lucide-react";
import { links, isLinkId, isProtectedLink } from "../../ops-link-config";
export const dynamic = "force-dynamic";
export const metadata = {title:"Management Access | Stadium Ops",robots:{index:false,follow:false}};
export default async function UnlockPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{error?:string}>}){
  const {id}=await params;
  if(!isLinkId(id)||!isProtectedLink(id))notFound();
  const item=links[id];
  const {error}=await searchParams;
  const back=id==="temp-review"?"/?section=food-safety":"/?section=suites";
  return <main className="ops-unlock-shell">
    <header className="ops-unlock-brand"><span>STADIUM</span><strong> OPS</strong></header>
    <a href={back} className="back-button persistent-back ops-unlock-back"><ArrowLeft size={18}/> BACK TO {id==="temp-review"?"FOOD SAFETY":"SUITES"}</a>
    <div className="ops-unlock-card">
      <div className="ops-tool-icon"><LockKeyhole size={30} strokeWidth={1.7}/></div>
      <h1>{item.title}</h1>
      <p>Enter the StadiumOps management PIN to open this tool.</p>
      <form action={"/api/hub/launch/"+id} method="post">
        <label htmlFor="management-pin">Management PIN</label>
        <input id="management-pin" type="password" inputMode="numeric" name="password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} required maxLength={128} placeholder="••••"/>
        {error==="incorrect"&&<p role="alert" className="ops-unlock-error">Incorrect PIN. Please try again.</p>}
        {error==="unavailable"&&<p role="alert" className="ops-unlock-error">This tool is temporarily unavailable. Contact your administrator.</p>}
        <button className="ops-launch" type="submit"><UnlockKeyhole size={18} aria-hidden="true"/> Unlock</button>
      </form>
    </div>
  </main>;
}
