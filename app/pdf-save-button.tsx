"use client";
import { useEffect,useRef,useState } from "react";
import { Download, LoaderCircle } from "lucide-react";

export default function PdfSaveButton({url,name,className="doc-tag-save"}:{url:string;name:string;className?:string}){
  const fileRef=useRef<File|null>(null),promiseRef=useRef<Promise<File>|null>(null);
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const [fallback,setFallback]=useState(false);
  function load(){
    if(fileRef.current)return Promise.resolve(fileRef.current);
    if(promiseRef.current)return promiseRef.current;
    const job=fetch(url,{cache:"no-store"}).then(async res=>{
      if(!res.ok)throw new Error("Unable to load PDF");
      const blob=await res.blob();
      if(!blob.size||!blob.type.includes("application/pdf"))throw new Error("PDF unavailable");
      const file=new File([blob],name,{type:"application/pdf"});
      fileRef.current=file;return file;
    }).finally(()=>{promiseRef.current=null});
    promiseRef.current=job;return job;
  }
  useEffect(()=>{fileRef.current=null;void load().catch(()=>{});},[url,name]);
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
      void load().then(()=>setNotice("PDF ready. Tap Save PDF to save it.")).catch(()=>{setNotice("Could not prepare the PDF. Try opening it directly.");setFallback(true);}).finally(()=>setBusy(false));
      return;
    }
    const shareData={files:[file]};
    if(mobile&&typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare(shareData)){
      // Call synchronously during the real tap; don't fetch after it.
      setBusy(true);
      navigator.share(shareData).then(()=>setNotice("Share sheet closed.")).catch(error=>{
        if(error?.name!=="AbortError"){setNotice("Use the PDF preview and choose Share → Save to Files.");setFallback(true);}
      }).finally(()=>setBusy(false));
    }else if(mobile){
      // Some installed web apps do not support download attributes or file sharing.
      window.open(url,"_blank","noopener,noreferrer");
      setNotice("In the PDF preview, tap Share and choose Save to Files.");setFallback(true);
    }else desktopDownload(file);
  }
  return <div className="pdf-save-wrap"><button type="button" className={className} onClick={save} disabled={busy} aria-label={"Save "+name}>{busy?<LoaderCircle className="pdf-save-spinner" size={17}/>:<Download size={17}/>} <span>{busy?"Preparing…":"Save PDF"}</span></button>
    {notice&&<div className="pdf-save-feedback" role="status">{notice}{fallback&&<> <a href={url} target="_blank" rel="noreferrer">Open PDF</a></>}</div>}
  </div>;
}
