import {redirect} from "next/navigation";
import {BACKUP_FULFILLMENT_PATH,validBackupDate,validBackupId,BACKUP_ORDER,type BackupStatus} from "../../../backup-product-types";
import BackupOrdering from "./ordering";
export const dynamic="force-dynamic";
export const metadata={title:"Backup Product Request | StadiumOps",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const query=await searchParams;
  // Existing push notifications and saved tracker deep links must go through the protected dashboard.
  if(query.stage||query.request||query.date||query.event){
    const params=new URLSearchParams();
    if(validBackupId(query.event))params.set("event",query.event);
    else if(validBackupDate(query.date))params.set("date",query.date);
    if(typeof query.stage==="string"&&BACKUP_ORDER.includes(query.stage as BackupStatus))params.set("stage",query.stage);
    if(validBackupId(query.request))params.set("request",query.request);
    redirect(BACKUP_FULFILLMENT_PATH+(params.size?"?"+params.toString():""));
  }
  return <BackupOrdering/>;
}
