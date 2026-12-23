import { ArrowLeft, Tags, FileText, Download, ChevronRight } from "lucide-react";
import { cartDepartments } from "../../cart-tag-types";
export const metadata={title:"Cart Tags | Stadium Ops"};
export default function Page(){
  return <main className="doc-directory"><div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <a href="/culinary-documents" className="back-button ops-unlock-back"><ArrowLeft size={18}/> CULINARY DOCUMENTS</a>
    <header className="ops-directory-heading"><div className="ops-tool-icon"><Tags size={29}/></div><h1>CART TAGS</h1></header>
    <div className="doc-tag-list">{cartDepartments.map(d=><article className="doc-tag-row" key={d.id} style={{"--tag-color":d.color} as React.CSSProperties}>
      <a className="doc-tag-open" href={"/api/cart-tags/"+d.id} target="_blank" rel="noreferrer"><FileText size={26}/><div><strong>{d.name}</strong><span>Open cart tag</span></div><ChevronRight size={22}/></a>
      <a className="doc-tag-save" href={"/api/cart-tags/"+d.id+"?download=1"} download={d.name+" Cart Tag.pdf"} aria-label={"Save "+d.name+" cart tag"}><Download size={17}/> <span>Save PDF</span></a>
    </article>)}</div>
  </main>;
}
