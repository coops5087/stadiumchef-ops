"use client";
import { ArrowLeft, BellRing, ClipboardCheck, CookingPot, ExternalLink, LockKeyhole, ShieldCheck, Truck } from "lucide-react";
import { links, isProtectedLink, type LinkId } from "./ops-link-config";
function AccessRow({ id }: { id: LinkId }) {
  const item = links[id];
  const locked = isProtectedLink(id);
  return <div className="ops-access-row"><div className="ops-access-main"><div className="ops-access-copy"><div className="ops-role">{item.role}</div><h3>{item.title}</h3><p>{item.description}</p></div><div className="ops-access-actions">
    <a className="ops-launch" href={"/api/hub/launch/"+id} rel="noreferrer" aria-label={"Open "+item.title+(locked?", password required":"")}>Open app {locked?<LockKeyhole size={16}/>:<ExternalLink size={16}/>}</a>
    {locked&&<span className="ops-protected-note">Password required</span>}
  </div></div></div>;
}
function ToolGroup({ name, description, Icon, ids }: { name:string; description:string; Icon:typeof Truck; ids:LinkId[] }) {
  return <section className="ops-tool-group"><div className="ops-tool-heading"><div className="ops-tool-icon"><Icon size={27} strokeWidth={1.7}/></div><div><h2>{name}</h2><p>{description}</p></div></div><div className="ops-access-list">{ids.map(id=><AccessRow key={id} id={id}/>)}</div></section>;
}
export default function OpsLinks({ section,goBack }: { section:"suites"|"food-safety"; goBack:()=>void }) {
  const suites=section==="suites", Icon=suites?CookingPot:ShieldCheck;
  return <section className="main-content ops-directory">
    <button className="back-button" onClick={goBack}><ArrowLeft size={18}/> BACK TO DASHBOARD</button>
    <header className="ops-directory-heading"><div className="ops-tool-icon"><Icon size={31} strokeWidth={1.7}/></div><div><h1>{suites?"SUITES":"FOOD SAFETY"}</h1><p>{suites?"Production readiness and food delivery tracking.":"Temperature log capture and manager review."}</p></div></header>
    {suites?<><ToolGroup name="Suites Push Tracker" description="Hot-box dispatch and arrival tracking." Icon={Truck} ids={["push-crew","push-manager"]}/><ToolGroup name="Suites Food Ready" description="Menu readiness and team alerts." Icon={BellRing} ids={["food-team","food-chef"]}/></>:<ToolGroup name="MBS Temperature Log Tracker" description="Capture and archive temperature log photos." Icon={ClipboardCheck} ids={["temp-capture","temp-review"]}/>}
  </section>;
}
