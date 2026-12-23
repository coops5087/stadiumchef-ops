import { ArrowLeft, Tags, FileText, ChevronRight } from "lucide-react";
import PdfSaveButton from "../../pdf-save-button";
import { cartDepartments } from "../../cart-tag-types";
export const metadata={title:"Cart Tags | Stadium Ops"};
export default function Page(){
  return <main className="doc-directory"><div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <a href="/culinary-documents" className="back-button persistent-back ops-unlock-back"><ArrowLeft size={18}/> CULINARY DOCUMENTS</a>
    <header className="ops-directory-heading"><div className="ops-tool-icon"><Tags size={29}/></div><h1>CART TAGS</h1></header>
    <div className="doc-tag-list">{cartDepartments.map(d=><article className="doc-tag-row" key={d.id} style={{"--tag-color":d.color} as React.CSSProperties}>
      <a className="doc-tag-open" href={"/document/cart-tags/"+d.id}><FileText size={26}/><div><strong>{d.name}</strong><span>Open cart tag</span></div><ChevronRight size={22}/></a>
      <PdfSaveButton url={"/api/cart-tags/"+d.id} name={d.name+" Cart Tag.pdf"}/>
    </article>)}</div>
  </main>;
}
