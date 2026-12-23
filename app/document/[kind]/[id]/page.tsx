import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { CAL_COOKIE,calendarAllowed } from "../../../calendar-auth";
import { OWNER_COOKIE } from "../../../one-sheet-auth";
import { documentDetails } from "../../../document-source";
import DocumentViewer from "./viewer";
export const dynamic="force-dynamic";
export const metadata={title:"Document | Stadium Ops",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{kind:string;id:string}>}){
  const {kind,id}=await params;
  if(kind==="calendar"){
    const jar=await cookies();
    if(!calendarAllowed(jar.get(CAL_COOKIE)?.value,jar.get(OWNER_COOKIE)?.value))notFound();
  }
  const details=await documentDetails(kind,id);
  if(!details)notFound();
  return <DocumentViewer {...details} preview={"/api/document-preview/"+kind+"/"+id}/>;
}
