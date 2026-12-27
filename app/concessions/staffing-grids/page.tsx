import {cookies} from "next/headers";
import {isOwnerSession,OWNER_COOKIE} from "../../one-sheet-auth";
import {staffingGrids} from "../../staffing-grid-store";
import StaffingGridLibrary from "./library";
export const dynamic="force-dynamic";
export const metadata={title:"Staffing Grids | Stadium Ops",robots:{index:false,follow:false}};
export default async function Page(){
 const owner=isOwnerSession((await cookies()).get(OWNER_COOKIE)?.value);
 try{return <StaffingGridLibrary initial={await staffingGrids()} owner={owner}/>;}
 catch{return <StaffingGridLibrary initial={[]} owner={owner} unavailable/>;}
}
