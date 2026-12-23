"use client";
import { useEffect,useState } from "react";
import { ArrowLeft,ExternalLink,Minus,Plus,FileText } from "lucide-react";
import PdfSaveButton from "../../../pdf-save-button";
export default function DocumentViewer({title,name,url,back,backTitle,subtitle,preview,images,initial,excelUrl,excelName,worksheet}:{title:string;name:string;url:string;back:string;backTitle:string;subtitle:string;preview:string;images?:string[];initial:number;excelUrl?:string;excelName?:string;worksheet?:string}){
  const [pages,setPages]=useState(images?.length||1),[zoom,setZoom]=useState(1),[failed,setFailed]=useState(false);
  useEffect(()=>{
    if(images){if(initial>1)requestAnimationFrame(()=>document.getElementById("document-page-"+initial)?.scrollIntoView({block:"start"}));return;}
    let active=true;
    fetch(preview+"?info=1").then(r=>{if(!r.ok)throw new Error();return r.json()}).then(d=>{if(active)setPages(Math.min(30,d.pages||1))}).catch(()=>{});
    return()=>{active=false};
  },[preview,images,initial]);
  return <main className="document-view-shell">
    <header className="document-toolbar">
      <a className="persistent-back" href={back} aria-label={"Back to "+backTitle}><ArrowLeft size={19}/> Back</a>
      <div className="document-toolbar-title"><FileText size={19}/><span>{title}{subtitle&&<small>{subtitle}</small>}</span></div>
      <PdfSaveButton url={url} name={name}/>
    </header>
    <div className="document-view-controls"><button type="button" onClick={()=>setZoom(z=>Math.max(.8,z-.25))} disabled={zoom<=.8} aria-label="Zoom out"><Minus size={18}/></button><button type="button" onClick={()=>setZoom(1)}>{Math.round(zoom*100)}%</button><button type="button" onClick={()=>setZoom(z=>Math.min(2.5,z+.25))} disabled={zoom>=2.5} aria-label="Zoom in"><Plus size={18}/></button><a href={url} target="_blank" rel="noreferrer"><ExternalLink size={15}/> {excelUrl?"Open PDF":"Open original PDF"}</a>{excelUrl&&excelName&&<PdfSaveButton url={excelUrl} name={excelName} format="xlsx"/>}</div>
    {worksheet&&<p className="document-worksheet-note">{worksheet==="Cold"?"Use the Cold worksheet in Excel; the other tab contains hot-holding instructions.":"Use the Hot worksheet in Excel."}</p>}
    {failed&&<p className="document-preview-error">Preview unavailable. <a href={url} target="_blank" rel="noreferrer">Open original PDF</a> or use Save PDF.</p>}
    <div className="document-pages">{Array.from({length:pages},(_,i)=><div id={"document-page-"+(i+1)} key={i} className="document-page" style={{width:(100*zoom)+"%"}}><img src={images?.[i]||preview+"?page="+(i+1)} alt={title+" page "+(i+1)} loading={i===0||i===initial-1?"eager":"lazy"} onError={()=>setFailed(true)}/></div>)}</div>
  </main>;
}
