import {ArrowLeft,Wrench,ClipboardList} from "lucide-react";
import type {ReactNode} from "react";
import styles from "./maintenance.module.css";
export default function Shell({title,subtitle,manager=false,back="/maintenance",children}:{title:string;subtitle?:string;manager?:boolean;back?:string;children:ReactNode}){
 const Icon=manager?ClipboardList:Wrench;
 return <main className={styles.shell}>
  <div className={styles.brand}>STADIUM <strong>OPS</strong></div>
  <a className="back-button persistent-back" href={back}><ArrowLeft size={18}/> {back==="/"?"BACK TO DASHBOARD":"BACK TO MAINTENANCE"}</a>
  <header className={styles.header}><div className={styles.headerIcon}><Icon size={31}/></div><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div></header>
  {children}
 </main>;
}
