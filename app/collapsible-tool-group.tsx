import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Native disclosure: closed on entry, keyboard-accessible, and independently expandable. */
export default function CollapsibleToolGroup({name,accent="hot-box",Icon,children,initiallyOpen=false,bodyClassName=""}:{
  name:string;
  accent?:"hot-box"|"game-day"|"food-safety"|"safety-documents";
  Icon:LucideIcon;
  children:ReactNode;
  initiallyOpen?:boolean;
  bodyClassName?:string;
}){
  return <details className={`ops-tool-group ops-group-${accent} ops-collapsible-group`} open={initiallyOpen||undefined}>
    <summary className="ops-tool-heading ops-disclosure-heading">
      <span className="ops-tool-icon"><Icon size={25} strokeWidth={1.8} aria-hidden="true"/></span>
      <span className="ops-disclosure-name">{name}</span>
      <ChevronDown className="ops-disclosure-chevron" size={23} strokeWidth={2.2} aria-hidden="true"/>
    </summary>
    <div className={bodyClassName||"ops-access-list"}>{children}</div>
  </details>;
}
