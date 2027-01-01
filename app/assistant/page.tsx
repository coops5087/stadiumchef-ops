import {cookies} from "next/headers";
import {AI_COOKIE,validAssistantSession} from "./auth";
import {backupDate} from "../backup-product-types";
import Workspace from "./workspace";
export const dynamic="force-dynamic";
export const metadata={title:"StadiumOps AI | Culinary Operations Assistant",robots:{index:false,follow:false}};
export default async function Page(){
 const authenticated=validAssistantSession((await cookies()).get(AI_COOKIE)?.value);
 return <Workspace authenticated={authenticated} today={backupDate()}/>;
}
