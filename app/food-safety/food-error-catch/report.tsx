"use client";
import {useState,useRef,useEffect,type FormEvent} from "react";
import {Camera,CheckCircle2,Send,Trash2,Plus,ImagePlus} from "lucide-react";
import {recordOpsTask} from "../../analytics-client";
import {FOOD_CATCH_API,MAX_CATCH_PHOTO,catchRef,catchStamp} from "../../food-error-catch-types";
import s from "../../maintenance/maintenance.module.css";

async function preparePhoto(file:File){
 if(!file.type.startsWith("image/")&&!/\.(heic|heif|jpg|jpeg|png|webp)$/i.test(file.name))throw Error("Choose a photo.");
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error("Could not open this photo. Try taking a new photo or a screenshot."));img.src=url;});
  if(!img.naturalWidth||!img.naturalHeight)throw Error("Could not open this photo.");
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  if(!ctx)throw Error("Unable to prepare photo.");
  for(const [max,quality] of [[1600,.82],[1200,.72],[900,.60]]){
   const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const result=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
   if(result&&result.size<=MAX_CATCH_PHOTO)return new File([result],"food-error-catch.jpg",{type:"image/jpeg"});
  }
  throw Error("Photo is too large. Try a smaller photo.");
 }finally{URL.revokeObjectURL(url);}
}
export default function Report(){
 const [name,setName]=useState(""),[location,setLocation]=useState(""),[description,setDescription]=useState("");
 const [photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(""),[preparing,setPreparing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [receipt,setReceipt]=useState<{id:string;createdAt:string}|null>(null);
 const id=useRef(""),picker=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),submitting=useRef(false);
 useEffect(()=>{if(!photo){setPreview("");return;}const u=URL.createObjectURL(photo);setPreview(u);return()=>URL.revokeObjectURL(u);},[photo]);
 async function choose(file?:File){
  if(!file||preparing||busy)return;
  setPreparing(true);setError("");
  try{setPhoto(await preparePhoto(file));id.current="";}catch(e){setError(e instanceof Error?e.message:"Unable to prepare photo.");}
  finally{setPreparing(false);if(picker.current)picker.current.value="";if(camera.current)camera.current.value="";}
 }
 function reset(){setName("");setLocation("");setDescription("");setPhoto(null);setReceipt(null);setError("");id.current="";}
 async function submit(e:FormEvent){
  e.preventDefault();if(submitting.current||preparing)return;
  if(!name.trim()||!location.trim()||!description.trim()){setError("Enter your name, location, and a description.");return;}
  submitting.current=true;setBusy(true);setError("");
  try{
   if(!id.current)id.current=crypto.randomUUID();
   const form=new FormData();
   for(const [key,value] of Object.entries({id:id.current,name,location,description}))form.set(key,value);
   if(photo)form.set("photo",photo);
   const response=await fetch(FOOD_CATCH_API,{method:"POST",body:form});
   const data=await response.json().catch(()=>({}));
   if(!response.ok||!data.receipt)throw Error(data.error||"Unable to submit. Please retry.");
   recordOpsTask("food-error-catch-report");setReceipt(data.receipt);setPhoto(null);
  }catch(e){setError(e instanceof Error?e.message:"Unable to submit. Please retry.");}
  finally{submitting.current=false;setBusy(false);}
 }
 if(receipt)return <section className={s.successPanel} aria-live="polite"><CheckCircle2 size={54}/><h2>Great Catch!</h2><p>Your report has been submitted.</p><p><strong>{catchRef(receipt.id)}</strong> · {catchStamp(receipt.createdAt)}</p><button className={s.primary} onClick={reset}><Plus size={20}/> Report Another Catch</button></section>;
 return <form className={s.panel} onSubmit={submit}>
  <fieldset className={s.form} disabled={busy}>
   <label>Name<input required maxLength={100} autoComplete="name" placeholder="Who caught the error?" value={name} onChange={e=>{setName(e.target.value);id.current="";}}/></label>
   <label>Location<input required maxLength={150} placeholder="e.g. S2 Kitchen, 115 West Nest" value={location} onChange={e=>{setLocation(e.target.value);id.current="";}}/></label>
   <label>Describe the food error and how you caught it<textarea required maxLength={2000} rows={5} placeholder="What could have gone wrong? How did you catch and prevent it?" value={description} onChange={e=>{setDescription(e.target.value);id.current="";}}/></label>
   <div className={s.photoInput}><strong>Photo <span className={s.optional}>(optional)</span></strong>
    <input aria-label="Choose photo from library" ref={picker} className={s.hiddenInput} type="file" accept="image/*" onChange={e=>choose(e.target.files?.[0])}/>
    <input aria-label="Take photo with camera" ref={camera} className={s.hiddenInput} type="file" accept="image/*" capture="environment" onChange={e=>choose(e.target.files?.[0])}/>
    {preview&&<div className={s.preview}><img src={preview} alt="Food error photo preview"/><button type="button" className={s.secondary} disabled={preparing} onClick={()=>{setPhoto(null);id.current="";}}><Trash2 size={17}/> Remove Photo</button></div>}
    <div className={s.photoButtons}><button type="button" className={s.upload} disabled={preparing} onClick={()=>camera.current?.click()}><Camera size={22}/> Take Photo</button><button type="button" className={s.upload} disabled={preparing} onClick={()=>picker.current?.click()}><ImagePlus size={22}/> Choose Photo</button></div>
    {preparing&&<p className={s.muted} role="status">Preparing photo…</p>}
   </div>
   {error&&<p className={s.error} role="alert">{error}</p>}
   <button className={s.primary} type="submit" disabled={busy||preparing}><Send size={20}/>{busy?"Submitting…":"Submit Food Error Catch"}</button>
  </fieldset>
 </form>;
}
