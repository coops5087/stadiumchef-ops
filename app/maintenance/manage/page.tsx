import {cookies} from "next/headers";
import {MAINTENANCE_AUTH_COOKIE,validMaintenanceSession} from "../../maintenance-auth";
import Shell from "../shell";
import Unlock from "./unlock";
import Manager from "./manager";
export const dynamic="force-dynamic";
export const metadata={title:"Maintenance Management | StadiumOps",robots:{index:false,follow:false}};
export default async function Page(){
 const authenticated=validMaintenanceSession((await cookies()).get(MAINTENANCE_AUTH_COOKIE)?.value);
 return <Shell manager title="Maintenance Management" subtitle={authenticated?"Work orders and repair progress":"Manager access"}>{authenticated?<Manager/>:<Unlock/>}</Shell>;
}
