const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const {createCanvas,loadImage}=require("@napi-rs/canvas"),{PDFDocument}=require("pdf-lib");
function load(file){
 const abs=path.resolve(file);
 const code=ts.transpileModule(fs.readFileSync(abs,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function("require","module","exports",code)(name=>name==="server-only"?{}:name.startsWith(".")?load(path.resolve(path.dirname(abs),name+".ts")):require(name),mod,mod.exports);
 return mod.exports;
}
const urls=new Map();let seq=0;
const createOriginal=URL.createObjectURL,revokeOriginal=URL.revokeObjectURL;
global.URL.createObjectURL=file=>{const key="photo:"+ ++seq;urls.set(key,file);return key};
global.URL.revokeObjectURL=key=>urls.delete(key);
global.Image=class{
 set src(url){urls.get(url).arrayBuffer().then(b=>loadImage(Buffer.from(b))).then(img=>{this.image=img;this.naturalWidth=img.width;this.naturalHeight=img.height;this.onload()}).catch(()=>this.onerror())}
};
global.document={createElement(tag){
 assert.equal(tag,"canvas");
 const canvas=createCanvas(1,1);
 return {
  set width(n){canvas.width=n},get width(){return canvas.width},
  set height(n){canvas.height=n},get height(){return canvas.height},
  getContext(){const ctx=canvas.getContext("2d");return {set fillStyle(v){ctx.fillStyle=v},fillRect:(...a)=>ctx.fillRect(...a),drawImage:(image,...a)=>ctx.drawImage(image.image,...a)}},
  toBlob(cb,type,q){cb(new Blob([canvas.encodeSync("jpeg",Math.round(q*100))],{type}))}
 };
}};
function photo(w,h,label){
 const canvas=createCanvas(w,h),ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.fillStyle="#111";ctx.font="36px sans-serif";ctx.fillText(label,30,55);
 for(let i=1;i<25;i++){ctx.fillRect(30,60+i*30,w-60,2)}
 return new File([canvas.encodeSync("png")],label+".png",{type:"image/png"});
}
(async()=>{
 const {convertStaffingPhotos}=load("app/staffing-grid-photos.ts");
 const {validateStaffingPdf,renderStaffingPages}=load("app/staffing-grid-render.ts");
 const files=[photo(1500,1900,"1"),photo(1900,1500,"2"),photo(1200,1800,"3"),photo(1800,1200,"4")];
 const converted=await convertStaffingPhotos(files);
 assert.equal(converted.type,"application/pdf");assert.ok(converted.size<=4000000);
 const result=await validateStaffingPdf(converted);assert.equal(result.pages,4);
 const doc=await PDFDocument.load(result.bytes);
 const expected=[1500/1900,1900/1500,1200/1800,1800/1200];
 doc.getPages().forEach((page,i)=>assert.ok(Math.abs(page.getWidth()/page.getHeight()-expected[i])<0.002));
 assert.equal(urls.size,0);
 await assert.rejects(convertStaffingPhotos([]),/1–12 photos/);
 await assert.rejects(convertStaffingPhotos(Array(13).fill(files[0])),/1–12 photos/);
 await assert.rejects(convertStaffingPhotos([new File(["x"],"oops.pdf",{type:"application/pdf"})]),/image files/);
 await assert.rejects(convertStaffingPhotos([new File(["x"],"oops.jpg",{type:"image/jpeg"})]),/Could not open/);
 assert.equal(urls.size,0);
 global.URL.createObjectURL=createOriginal;global.URL.revokeObjectURL=revokeOriginal;delete global.document;delete global.Image;
 const previews=await renderStaffingPages(result.bytes,4);assert.equal(previews.length,4);
 console.log("PASS: 4 ordered photo pages (portrait + landscape), PDF size and rendering, invalid files, page count and URL cleanup.");
})().catch(e=>{console.error(e);process.exitCode=1});
