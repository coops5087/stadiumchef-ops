import {ArrowLeft,ShieldCheck,ClipboardCheck} from "lucide-react";
import type {ReactNode} from "react";
import s from "../../maintenance/maintenance.module.css";
import {FOOD_CATCH_PATH} from "../../food-error-catch-types";

export default function CatchShell({review=false,children}:{review?:boolean;children:ReactNode}){
 const Icon=review?ClipboardCheck:ShieldCheck;
 return <main className={s.shell}>
  <div className={s.brand}>STADIUM <strong>OPS</strong></div>
  <a className="back-button persistent-back" href={review?FOOD_CATCH_PATH:"/?section=food-safety"}><ArrowLeft size={18}/> {review?"BACK TO FOOD ERROR CATCH":"BACK TO FOOD SAFETY"}</a>
  <header className={s.header}><span className={s.headerIcon}><Icon size={31} aria-hidden="true"/></span>
   <div><h1>{review?"Review Food Error Catches":"Food Error Catch"}</h1><p>{review?"Submitted catches · Management":"Share a food error caught before it happened."}</p></div>
  </header>
  {children}
 </main>;
}
