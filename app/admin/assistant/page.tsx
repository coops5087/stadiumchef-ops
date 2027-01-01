import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {isOwnerSession,OWNER_COOKIE} from "../../one-sheet-auth";
import UsagePanel from "./usage-panel";
export const dynamic="force-dynamic";
export const metadata={title:"StadiumOps AI Pilot | Owner",robots:{index:false,follow:false}};
export default async function Page(){if(!isOwnerSession((await cookies()).get(OWNER_COOKIE)?.value))redirect("/admin");return <UsagePanel/>;}
