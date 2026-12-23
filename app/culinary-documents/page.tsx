import { ArrowLeft, FileText, Tags, ChevronRight, FileSpreadsheet, ExternalLink } from "lucide-react";
export const metadata={title:"Culinary Documents | Stadium Ops"};
export default function Page(){
  return <main className="doc-directory"><div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <a href="/" className="back-button persistent-back ops-unlock-back"><ArrowLeft size={18}/> BACK TO DASHBOARD</a>
    <header className="ops-directory-heading"><div className="ops-tool-icon"><FileText size={29}/></div><h1>CULINARY DOCUMENTS</h1></header>
    <div style={{display:"grid",gap:12}}>
      <a className="doc-category" href="/culinary-documents/cart-tags"><div className="ops-tool-icon"><Tags size={25}/></div><strong>Cart Tags</strong><ChevronRight size={23}/></a>
      <a className="doc-category" href="https://app.smartsheet.com/dashboards/QMCrv6Vc4HR2rpcMQhMv8MxG2C6RwxwR2GcfJ2P1" target="_blank" rel="noopener noreferrer"><div className="ops-tool-icon"><FileSpreadsheet size={25} aria-hidden="true"/></div><strong>Smartsheet Dashboard</strong><ExternalLink size={23} aria-hidden="true"/></a>
    </div>
  </main>;
}
