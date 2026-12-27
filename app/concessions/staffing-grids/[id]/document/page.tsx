import {notFound} from "next/navigation";
import {staffingGrid} from "../../../../staffing-grid-store";
import {gridAsset,gridDateLabel,gridFileName,gridLibraryPath} from "../../../../staffing-grid-types";
import DocumentViewer from "../../../../document/[kind]/[id]/viewer";
export const dynamic="force-dynamic";
export const metadata={title:"Staffing Grid PDF | Stadium Ops",robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{page?:string}>}){
 const {id}=await params,grid=await staffingGrid(id);
 if(!grid)notFound();
 const initial=Math.max(1,Math.min(grid.pageCount,Math.floor(Number((await searchParams).page)||1)));
 return <DocumentViewer title={grid.eventName} name={gridFileName(grid)} subtitle={gridDateLabel(grid.eventDate)} url={gridAsset(id,"pdf")} back={gridLibraryPath+"/"+id} backTitle="Staffing Grid" initial={initial} preview="" images={Array.from({length:grid.pageCount},(_,i)=>gridAsset(id,"page-"+(i+1)))}/>;
}
