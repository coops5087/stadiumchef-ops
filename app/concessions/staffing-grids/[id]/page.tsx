import {notFound} from "next/navigation";
import {staffingGrid} from "../../../staffing-grid-store";
import StaffingGridViewer from "./viewer";
export const dynamic="force-dynamic";
export const metadata={title:"Staffing Grid | Stadium Ops",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const item=await staffingGrid(id);
 if(!item)notFound();
 return <StaffingGridViewer grid={item}/>;
}
