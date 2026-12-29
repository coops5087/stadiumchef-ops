import {ChevronRight,ClipboardPlus,LockKeyhole} from "lucide-react";
import Shell from "./shell";
import styles from "./maintenance.module.css";
export const metadata={title:"Maintenance Request | StadiumOps"};
export default function Page(){
 return <Shell title="Maintenance Request" back="/">
  <div className={styles.directory}>
   <a href="/maintenance/report" className={styles.directoryCard}><span className={styles.headerIcon}><ClipboardPlus size={27}/></span><div><h2>Report an equipment issue</h2><p>Staff access · Submit a new work order</p></div><ChevronRight size={22}/></a>
   <a href="/maintenance/manage" className={styles.directoryCard}><span className={styles.headerIcon}><LockKeyhole size={27}/></span><div><h2>Maintenance Management</h2><p>Manager access · Track and resolve work orders</p></div><ChevronRight size={22}/></a>
  </div>
 </Shell>;
}
