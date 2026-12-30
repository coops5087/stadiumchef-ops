import {cookies} from "next/headers";
import {CATCH_AUTH_COOKIE,validCatchSession} from "../../../food-error-catch-auth";
import CatchShell from "../shell";
import Unlock from "./unlock";
import Review from "./review";
export const dynamic="force-dynamic";
export const metadata={title:"Review Food Error Catches | StadiumOps",robots:{index:false,follow:false}};
export default async function Page(){
 const authorized=validCatchSession((await cookies()).get(CATCH_AUTH_COOKIE)?.value);
 return <CatchShell review>{authorized?<Review/>:<Unlock/>}</CatchShell>;
}
