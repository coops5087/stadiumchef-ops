import { cookies } from "next/headers";
import { isOwnerSession, OWNER_COOKIE } from "../one-sheet-auth";
import AdminHome from "./panel";
export const dynamic = "force-dynamic";
export const metadata = {title:"StadiumChef Admin | Stadium Ops",robots:{index:false,follow:false}};
export default async function Page(){
  const owner=isOwnerSession((await cookies()).get(OWNER_COOKIE)?.value);
  return <AdminHome owner={owner}/>;
}
