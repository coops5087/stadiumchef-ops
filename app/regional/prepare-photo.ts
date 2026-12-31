import {MAX_REGIONAL_PHOTO} from "../regional-types";
export async function preparePhoto(file:File){
 if(!file.type.startsWith("image/")&&!/\.(heic|heif|jpg|jpeg|png|webp)$/i.test(file.name))throw Error("Choose a photo.");
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error("Could not open this photo. Try taking a new photo or a screenshot."));img.src=url;});
  if(!img.naturalWidth||!img.naturalHeight)throw Error("Could not open this photo.");
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  if(!ctx)throw Error("Unable to prepare photo.");
  for(const [max,quality] of [[1500,.80],[1100,.72],[850,.60],[600,.56]]){
   const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const result=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
   if(result&&result.size<=MAX_REGIONAL_PHOTO)return new File([result],"tasting.jpg",{type:"image/jpeg"});
  }
  throw Error("Photo is too large. Try a smaller photo.");
 }finally{URL.revokeObjectURL(url);}
}
