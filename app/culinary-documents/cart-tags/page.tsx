import { ArrowLeft, Tags } from "lucide-react";
import CartTagList from "../../cart-tag-list";
export const metadata={title:"Cart Tags | Stadium Ops"};
export default function Page(){
  return <main className="doc-directory"><div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <a href="/culinary-documents" className="back-button persistent-back ops-unlock-back"><ArrowLeft size={18}/> CULINARY DOCUMENTS</a>
    <header className="ops-directory-heading"><div className="ops-tool-icon"><Tags size={29}/></div><h1>CART TAGS</h1></header>
    <CartTagList/>
  </main>;
}
