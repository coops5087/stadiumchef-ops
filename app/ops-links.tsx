"use client";
import { ArrowLeft, BellRing, ClipboardCheck, CookingPot, ExternalLink, LockKeyhole, ShieldCheck, Truck } from "lucide-react";
import { links, type LinkId } from "./ops-link-config";
export type HubSession = {role: "staff" | "chef" | "manager" | "owner" | null; available: LinkId[]; authorized: LinkId[]; shares?: Record<string,string>};
function AccessRow({ id, session }: { id: LinkId; session: HubSession }) {
  const item = links[id];
  return <div className="ops-access-row"><div className="ops-access-main"><div className="ops-access-copy"><div className="ops-role">{item.role}</div><h3>{item.title}</h3><p>{item.description}</p></div><div className="ops-access-actions">
  {session.available.includes(id) ? <a className="ops-launch" href={"/api/hub/launch/"+id} rel="noreferrer">Open app <ExternalLink size={16}/></a> : <span className="ops-locked"><LockKeyhole size={14}/>{session.role?"Unavailable":"Access required"}</span>}
  </div></div></div>;
}
function ToolGroup({ name, description, Icon, ids, session }: { name:string; description:string; Icon:typeof Truck; ids:LinkId[]; session:HubSession }) {
  const visible = session.role ? ids.filter(id => session.authorized.includes(id)) : ids;
  if (!visible.length) return null;
  return <section className="ops-tool-group"><div className="ops-tool-heading"><div className="ops-tool-icon"><Icon size={27} strokeWidth={1.7}/></div><div><h2>{name}</h2><p>{description}</p></div></div><div className="ops-access-list">{visible.map(id=><AccessRow key={id} id={id} session={session}/>)}</div></section>;
}
export default function OpsLinks({ section,goBack,session,loading,requestActivation }: { section:"suites"|"food-safety"; goBack:()=>void; session:HubSession; loading:boolean; requestActivation:()=>void }) {
  const suites=section==="suites", Icon=suites?CookingPot:ShieldCheck;
  return <section className="main-content ops-directory">
    <button className="back-button" onClick={goBack}><ArrowLeft size={18}/> BACK TO DASHBOARD</button>
    <header className="ops-directory-heading"><div className="ops-tool-icon"><Icon size={31} strokeWidth={1.7}/></div><div><h1>{suites?"SUITES":"FOOD SAFETY"}</h1><p>{suites?"Production readiness and food delivery tracking.":"Temperature log capture and manager review."}</p></div></header>
    {!session.role && <div className="ops-private-notice"><LockKeyhole size={19}/><div><strong>{loading?"Checking access…":"Private culinary tools"}</strong><p>{loading?"":"Activate your device once to open its assigned apps."}</p>{!loading&&<button className="ops-launch ops-activate-inline" onClick={requestActivation}>Activate device</button>}</div></div>}
    {suites?<><ToolGroup name="Suites Push Tracker" description="Hot-box dispatch and arrival tracking." Icon={Truck} ids={["push-crew","push-manager","push-owner"]} session={session}/><ToolGroup name="Suites Food Ready" description="Menu readiness and team alerts." Icon={BellRing} ids={["food-team","food-chef"]} session={session}/></>:<ToolGroup name="MBS Temperature Log Tracker" description="Capture and archive temperature log photos." Icon={ClipboardCheck} ids={["temp-capture","temp-review"]} session={session}/>}
  </section>;
}
