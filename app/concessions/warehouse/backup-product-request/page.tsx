import {backupDate} from "../../../backup-product-types";
import BackupTracker from "./tracker";
export const dynamic="force-dynamic";
export const metadata={title:"Backup Product Request | StadiumOps",robots:{index:false,follow:false}};
export default function Page(){return <BackupTracker initialDate={backupDate()}/>;}
