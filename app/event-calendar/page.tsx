import { cookies } from "next/headers";
import { CAL_COOKIE,calendarAllowed,calendarConfigured } from "../calendar-auth";
import { OWNER_COOKIE } from "../one-sheet-auth";
import { calendarCurrent } from "../calendar-store";
import CalendarViewer from "./viewer";
export const dynamic="force-dynamic";
export const metadata={title:"Event Calendar | Stadium Ops",robots:{index:false,follow:false}};
export default async function Page(){
  const jar=await cookies(),allowed=calendarAllowed(jar.get(CAL_COOKIE)?.value,jar.get(OWNER_COOKIE)?.value);
  const data=allowed?await calendarCurrent().catch(()=>null):null;
  return <CalendarViewer allowed={allowed} configured={calendarConfigured()} months={data?.months||[]} version={data?.version||""}/>;
}
