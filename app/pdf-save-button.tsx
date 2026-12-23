"use client";
import { useEffect,useRef,useState } from "react";
import { XLSX_MIME } from "./food-safety-documents";
import { Download, LoaderCircle } from "lucide-react";

export default function PdfSaveButton({url,name,className="doc-tag-save",format="pdf"}:{url:string;name:string;className?:string;format?:"pdf"|"xlsx"}){
  const label=format==="xlsx"?"Excel":"PDF",mime=format==="xlsx"?XLSX_MIME:"application/pdf";
  const fileRef=useRef<File|null>(null),promiseRef=useRef<Promise<File>|null>(null);
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const [fallback,setFallback]=useState(false);
  function load(){
    if(fileRef.current)return Promise.resolve(fileRef.current);
    if(promiseRef.current)return promiseRef.current;
    const job=fetch(url,{cache:"no-store"}).then(async res=>{
      if(!res.ok)throw new Error("Unable to load "+label);
      const blob=await res.blob();
      if(!blob.size||!blob.type.includes(mime))throw new Error(label+" unavailable");
      const file=new File([blob],name,{type:mime});
      fileRef.current=file;return file;
    }).finally(()=>{promiseRef.current=null});
    promiseRef.current=job;return job;
  }
  useEffect(()=>{fileRef.current=null;void load().catch(()=>{});},[url,name,mime]);
  function desktopDownload(file:File){
    const object=URL.createObjectURL(file),a=document.createElement("a");
    a.href=object;a.download=file.name;document.body.appendChild(a);a.click();a.remove();
    window.setTimeout(()=>URL.revokeObjectURL(object),90000);
    setNotice("Download requested. Check your Downloads folder.");setFallback(true);
  }
  function save(){
    setNotice("");setFallback(false);
    const file=fileRef.current;
    const mobile=/iPad|iPhone|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)||window.matchMedia("(display-mode: standalone)").matches;
    if(!file){
      setBusy(true);
      void load().then(()=>setNotice(label+" ready. Tap Save "+label+" to save it.")).catch(()=>{setNotice("Could not prepare the "+label+" file. Try opening it directly.");setFallback(true);}).finally(()=>setBusy(false));
      return;
    }
    const shareData={files:[file]};
    if(mobile&&typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare(shareData)){
      // Call synchronously during the real tap; don't fetch after it.
      setBusy(true);
      navigator.share(shareData).then(()=>setNotice("Share sheet closed.")).catch(error=>{
        if(error?.name!=="AbortError"){setNotice(format==="xlsx"?"Open the Excel download directly.":"Use the PDF preview and choose Share → Save to Files.");setFallback(true);}
      }).finally(()=>setBusy(false));
    }else if(mobile){
      // Some installed web apps do not support download attributes or file sharing.
      window.open(url,"_blank","noopener,noreferrer");
      setNotice(format==="xlsx"?"Excel download requested. Check your downloads.":"In the PDF preview, tap Share and choose Save to Files.");setFallback(true);
    }else desktopDownload(file);
  }
  return <div className="pdf-save-wrap"><button type="button" className={className} onClick={save} disabled={busy} aria-label={"Save "+name}>{busy?<LoaderCircle className="pdf-save-spinner" size={17}/>:<Download size={17}/>} <span>{busy?"Preparing…":"Save "+label}</span></button>
    {notice&&<div className="pdf-save-feedback" role="status">{notice}{fallback&&<> <a href={url} target="_blank" rel="noreferrer">Open {label}</a></>}</div>}
  </div>;
}
