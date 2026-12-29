import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {isOwnerSession,OWNER_COOKIE} from "../../one-sheet-auth";
import AnalyticsDashboard from "./dashboard";
export const dynamic="force-dynamic";
export const metadata={title:"Usage Analytics | StadiumOps",robots:{index:false,follow:false}};
export default async function Page(){
  if(!isOwnerSession((await cookies()).get(OWNER_COOKIE)?.value))redirect("/admin");
  return <AnalyticsDashboard/>;
}
