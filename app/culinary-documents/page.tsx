import { ArrowLeft, FileText, Tags, FileSpreadsheet, ExternalLink } from "lucide-react";
import CollapsibleToolGroup from "../collapsible-tool-group";
import CartTagList from "../cart-tag-list";
export const metadata={title:"Culinary Documents | Stadium Ops"};
export default function Page(){
  return <main className="doc-directory"><div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <a href="/" className="back-button persistent-back ops-unlock-back"><ArrowLeft size={18}/> BACK TO DASHBOARD</a>
    <header className="ops-directory-heading"><div className="ops-tool-icon"><FileText size={29}/></div><h1>CULINARY DOCUMENTS</h1></header>
    <CollapsibleToolGroup name="Cart Tags" accent="safety-documents" Icon={Tags} bodyClassName="ops-disclosure-doc-body"><CartTagList/></CollapsibleToolGroup>
    <CollapsibleToolGroup name="The Heartbeat" accent="game-day" Icon={FileSpreadsheet}>
      <a className="ops-access-tile" href="https://app.smartsheet.com/dashboards/QMCrv6Vc4HR2rpcMQhMv8MxG2C6RwxwR2GcfJ2P1" target="_blank" rel="noopener noreferrer"><div className="ops-tile-title"><h3>Open The Heartbeat</h3><ExternalLink size={23} aria-hidden="true"/></div></a>
    </CollapsibleToolGroup>
  </main>;
}
