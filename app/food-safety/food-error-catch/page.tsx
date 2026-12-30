import {LockKeyhole,ChevronRight} from "lucide-react";
import CatchShell from "./shell";
import Report from "./report";
import {FOOD_CATCH_PATH} from "../../food-error-catch-types";
import s from "../../maintenance/maintenance.module.css";
import styles from "./catch.module.css";
export const metadata={title:"Food Error Catch | StadiumOps"};
export default function Page(){
 return <CatchShell>
   <Report/>
   <a className={s.secondary+" "+styles.reviewLink} href={FOOD_CATCH_PATH+"/review"}><LockKeyhole size={19}/><span>Review Catches</span><ChevronRight size={20}/></a>
 </CatchShell>;
}
