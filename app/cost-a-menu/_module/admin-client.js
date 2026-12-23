"use strict";
const form=document.getElementById("upload");
const note=document.getElementById("upload-status");
const button=document.getElementById("publish");
const size=2000000,max=16000000;
function show(message){note.textContent=message;}
async function send(url,options){
 const r=await fetch(url,{...options,cache:"no-store",credentials:"same-origin"});
 if(r.status===401){location.replace("/cost-a-menu/login?next=admin");throw new Error("Session expired. Sign in again.")}
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(j.error||"Upload failed. Please try again.");
 return j;
}
form.addEventListener("submit",async event=>{
 event.preventDefault();
 const weekly=document.getElementById("weekly").files[0],mog=document.getElementById("mog").files[0];
 if(!weekly||!mog){show("Choose both workbooks.");return;}
 if([weekly,mog].some(f=>!f.name.toLowerCase().endsWith(".xlsx")||f.size<22||f.size>max)){show("Each workbook must be an .xlsx file under 16 MB.");return;}
 const id=crypto.randomUUID(),counts={weekly:Math.ceil(weekly.size/size),mog:Math.ceil(mog.size/size)};
 button.disabled=true;
 try{
   for(const [kind,file] of [["weekly",weekly],["mog",mog]]){
     for(let i=0;i<counts[kind];i++){
       show("Uploading "+(kind==="weekly"?"vendor":"MOG")+" workbook ("+(i+1)+"/"+counts[kind]+")…");
       await send("/cost-a-menu/api/stage?id="+id+"&kind="+kind+"&index="+i,{method:"POST",headers:{"Content-Type":"application/octet-stream"},body:file.slice(i*size,(i+1)*size)});
     }
   }
   show("Checking both workbooks and building the price list…");
   const result=await send("/cost-a-menu/api/publish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,...counts})});
   show("Published "+result.count.toLocaleString()+" price records. All chefs will use the new list when they reopen Cost a Menu.");
   document.getElementById("current").textContent=result.count.toLocaleString()+" items · Vendor "+(result.asOf.weekly||"date unavailable")+" · MOG "+(result.asOf.mog||"date unavailable");
   form.reset();
 }catch(e){show(e.message||"Upload failed.");}
 finally{button.disabled=false;}
});
