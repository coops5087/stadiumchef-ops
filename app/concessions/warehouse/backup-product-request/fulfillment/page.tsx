import {cookies} from "next/headers";
import {backupDate} from "../../../../backup-product-types";
import {BACKUP_AUTH_COOKIE,validBackupSession} from "../../../../backup-fulfillment-auth";
import BackupFulfillment from "../tracker";
import FulfillmentUnlock from "./unlock";
export const dynamic="force-dynamic";
export const metadata={title:"Backup Product Fulfillment | StadiumOps",robots:{index:false,follow:false}};
export default async function Page(){
  const cookie=(await cookies()).get(BACKUP_AUTH_COOKIE)?.value;
  return validBackupSession(cookie)?<BackupFulfillment initialDate={backupDate()}/>:<FulfillmentUnlock/>;
}
