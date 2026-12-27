import { PDFDocument } from "pdf-lib";
import { STAFFING_GRID_MAX_BYTES, STAFFING_GRID_MAX_PAGES } from "./staffing-grid-types";

export function isStaffingPhoto(file:File){
 return file.type.startsWith("image/")||/\.(jpe?g|png|heic|heif|webp|gif|bmp|tiff?|avif)$/i.test(file.name);
}

async function photoJpeg(file:File,maxSide:number,quality:number){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  await new Promise<void>((resolve,reject)=>{
   image.onload=()=>resolve();
   image.onerror=()=>reject(new Error("Could not open "+file.name+". Try a JPEG or screenshot of that page."));
   image.src=url;
  });
  const w=image.naturalWidth,h=image.naturalHeight;
  if(!w||!h)throw new Error("Could not open "+file.name+". Try a JPEG or screenshot of that page.");
  if(w/h>4||h/w>4)throw new Error("Crop "+file.name+" to normal page proportions and try again.");
  const scale=Math.min(1,maxSide/Math.max(w,h));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(w*scale));
  canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext("2d");
  if(!ctx)throw new Error("Could not prepare your photo. Try a PDF instead.");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Could not prepare "+file.name+".")),"image/jpeg",quality));
  canvas.width=canvas.height=1;
  return new Uint8Array(await blob.arrayBuffer());
 }finally{URL.revokeObjectURL(url);}
}

// Each photo becomes one page, in the selected order. Compress locally rather
// than uploading originals, so the existing PDF limit and viewer still apply.
export async function convertStaffingPhotos(files:File[]){
 if(!files.length||files.length>STAFFING_GRID_MAX_PAGES)throw new Error("Choose 1–12 photos.");
 if(files.some(f=>!f.size||!isStaffingPhoto(f)))throw new Error("Choose image files only.");
 for(const [maxSide,quality] of [[2200,.86],[1800,.76],[1450,.65],[1100,.56]]){
  const doc=await PDFDocument.create();
  for(const file of files){
   const jpeg=await doc.embedJpg(await photoJpeg(file,maxSide,quality));
   const scale=792/Math.max(jpeg.width,jpeg.height);
   const width=jpeg.width*scale,height=jpeg.height*scale;
   const page=doc.addPage([width,height]);
   page.drawImage(jpeg,{x:0,y:0,width,height});
  }
  const bytes=await doc.save();
  if(bytes.byteLength<=STAFFING_GRID_MAX_BYTES)return new File([new Uint8Array(bytes)],"Staffing Grid.pdf",{type:"application/pdf"});
 }
 throw new Error("These photos are too large. Crop them to the grid or upload fewer pages at a time.");
}
