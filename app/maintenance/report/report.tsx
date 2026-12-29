"use client";
import {useState,useRef,useEffect,type FormEvent} from "react";
import {Camera,CheckCircle2,Send,Trash2,Plus} from "lucide-react";
import {AREAS,EQUIPMENT,MAINTENANCE_API,MAX_PHOTO_BYTES,orderRef,stamp} from "../../maintenance-types";
import s from "../maintenance.module.css";
async function photoJpeg(file:File){
 if(!file.type.startsWith("image/")&&!/\.(heic|heif|jpg|jpeg|png|webp)$/i.test(file.name))throw Error("Choose a photo.");
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error("Could not open this photo. Try taking a new photo or a screenshot."));img.src=url;});
  if(!img.naturalWidth||!img.naturalHeight)throw Error("Could not open this photo.");
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  if(!ctx)throw Error("Unable to prepare photo.");
  for(const [max,quality] of [[1600,.82],[1200,.72],[900,.6]]){
   const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
   if(blob&&blob.size<=MAX_PHOTO_BYTES)return new File([blob],"equipment.jpg",{type:"image/jpeg"});
  }
  throw Error("Photo is too large. Try a smaller photo.");
 }finally{URL.revokeObjectURL(url);}
}
export default function Report(){
 const [area,setArea]=useState(""),[location,setLocation]=useState(""),[equipment,setEquipment]=useState(""),[description,setDescription]=useState("");
 const [photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(""),[preparing,setPreparing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[receipt,setReceipt]=useState<{id:string;createdAt:string}|null>(null);
 const id=useRef(""),picker=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(!photo){setPreview("");return;}const u=URL.createObjectURL(photo);setPreview(u);return()=>URL.revokeObjectURL(u);},[photo]);
 async function choose(file?:File){
  if(!file)return;setPreparing(true);setError("");
  try{setPhoto(await photoJpeg(file));id.current="";}catch(e){setError(e instanceof Error?e.message:"Unable to prepare photo.");}finally{setPreparing(false);if(picker.current)picker.current.value="";if(camera.current)camera.current.value="";}
 }
 function reset(){setArea("");setLocation("");setEquipment("");setDescription("");setPhoto(null);setReceipt(null);setError("");id.current="";}
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||preparing)return;setBusy(true);setError("");
  try{
   if(!id.current)id.current=crypto.randomUUID();
   const form=new FormData();for(const [key,value] of Object.entries({id:id.current,area,location,equipment,description}))form.set(key,value);if(photo)form.set("photo",photo);
   const response=await fetch(MAINTENANCE_API,{method:"POST",body:form});
   const data=await response.json().catch(()=>({}));
   if(!response.ok||!data.receipt)throw Error(data.error||"Unable to submit. Please try again.");
   setReceipt(data.receipt);setPhoto(null);
  }catch(e){setError(e instanceof Error?e.message:"Unable to submit. Please retry.");}finally{setBusy(false);}
 }
 if(receipt)return <section className={s.successPanel}><CheckCircle2 size={54}/><h2>Request submitted</h2><p><strong>{orderRef(receipt.id)}</strong></p><p>{stamp(receipt.createdAt)}</p><p>Management can now view and track this work order.</p><button className={s.primary} onClick={reset}><Plus size={20}/> Submit another request</button></section>;
 return <form onSubmit={submit} className={s.panel}>
  <fieldset className={s.form} disabled={busy}>
   <label>Area<select required value={area} onChange={e=>{setArea(e.target.value);id.current="";}}><option value="">Select area</option>{AREAS.map(a=><option key={a}>{a}</option>)}</select></label>
   <label>Specific location <span className={s.optional}>{area==="Other"?"(required)":"(if applicable)"}</span><input required={area==="Other"} maxLength={150} placeholder="e.g. 115 West Nest, S2 Kitchen" value={location} onChange={e=>{setLocation(e.target.value);id.current="";}}/></label>
   <label>Piece of equipment<input required list="maintenance-equipment" maxLength={150} placeholder="e.g. Combi oven #2" value={equipment} onChange={e=>{setEquipment(e.target.value);id.current="";}}/><datalist id="maintenance-equipment">{EQUIPMENT.map(x=><option key={x} value={x}/>)}</datalist></label>
   <label>Description of issue<textarea required maxLength={2000} placeholder="What's wrong with the equipment?" rows={4} value={description} onChange={e=>{setDescription(e.target.value);id.current="";}}/></label>
   <div className={s.photoInput}><strong>Equipment photo <span className={s.optional}>(optional)</span></strong>
    <input ref={picker} className={s.hiddenInput} type="file" accept="image/*" onChange={e=>choose(e.target.files?.[0])}/>
    <input ref={camera} className={s.hiddenInput} type="file" accept="image/*" capture="environment" onChange={e=>choose(e.target.files?.[0])}/>
    {preview&&<div className={s.preview}><img src={preview} alt="Equipment photo preview"/><button type="button" className={s.secondary} onClick={()=>{setPhoto(null);id.current="";}}><Trash2 size={17}/> Remove photo</button></div>}
    <div className={s.photoButtons}><button type="button" className={s.upload} disabled={preparing} onClick={()=>camera.current?.click()}><Camera size={22}/> Take photo</button><button type="button" className={s.upload} disabled={preparing} onClick={()=>picker.current?.click()}>Choose photo</button></div>
    {preparing&&<p role="status">Preparing photo…</p>}
   </div>
   {error&&<p className={s.error} role="alert">{error}</p>}
   <button type="submit" className={s.primary} disabled={busy||preparing}><Send size={20}/>{busy?"Submitting…":"Submit maintenance request"}</button>
  </fieldset>
 </form>;
}
