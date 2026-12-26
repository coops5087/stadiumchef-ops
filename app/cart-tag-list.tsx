import { FileText, ChevronRight } from "lucide-react";
import PdfSaveButton from "./pdf-save-button";
import { cartDepartments } from "./cart-tag-types";

export default function CartTagList(){
  return <div className="doc-tag-list">{cartDepartments.map(d=><article className="doc-tag-row" key={d.id} style={{"--tag-color":d.color} as React.CSSProperties}>
    <a className="doc-tag-open" href={"/document/cart-tags/"+d.id}><FileText size={26}/><div><strong>{d.name}</strong><span>Open cart tag</span></div><ChevronRight size={22}/></a>
    <PdfSaveButton url={"/api/cart-tags/"+d.id} name={d.name+" Cart Tag.pdf"}/>
  </article>)}</div>;
}
