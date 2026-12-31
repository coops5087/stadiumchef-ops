const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),crypto=require("node:crypto");
const {BlobPreconditionFailedError,BlobNotFoundError}=require("@vercel/blob");
const next=require("next/server"),memory=new Map();
let sequence=0;
const mockBlob={
 BlobPreconditionFailedError,BlobNotFoundError,
 async head(name){const entry=memory.get(name);if(!entry)throw new BlobNotFoundError();return {etag:entry.etag};},
 // Simulate a download ETag that differs from the conditional-write version.
 async get(name){const entry=memory.get(name);return entry?{statusCode:200,stream:new Response(entry.bytes).body,blob:{etag:'"download-'+entry.etag+'"'}}:null;},
 async list({prefix,limit,cursor}){const all=[...memory.keys()].filter(k=>k.startsWith(prefix)).sort();const start=Number(cursor||0),blobs=all.slice(start,start+limit).map(pathname=>({pathname}));return {blobs,hasMore:start+limit<all.length,cursor:start+limit<all.length?String(start+limit):undefined};},
 async put(name,data,options){assert.equal(options.access,"private");const current=memory.get(name);if(options.ifMatch&&current?.etag!==options.ifMatch)throw new BlobPreconditionFailedError();if(current&&!options.allowOverwrite)throw Error("Already exists");memory.set(name,{bytes:Buffer.from(data),etag:String(++sequence)});return {};}
};
const cache=new Map();
function load(file){
 const abs=path.resolve(file);if(cache.has(abs))return cache.get(abs);
 const code=ts.transpileModule(fs.readFileSync(abs,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const mod={exports:{}};cache.set(abs,mod.exports);
 function localRequire(name){
  if(name==="server-only")return {};
  if(name==="@vercel/blob")return mockBlob;
  if(name==="next/server")return next;
  if(name.startsWith(".")){let p=path.resolve(path.dirname(abs),name);if(!fs.existsSync(p))p+=".ts";return load(p);}
  return require(name);
 }
 new Function("require","module","exports",code)(localRequire,mod,mod.exports);return mod.exports;
};
(async()=>{
 const api=load("app/api/regional/visits/route.ts"),authApi=load("app/api/regional/auth/route.ts"),photoApi=load("app/api/regional/photo/route.ts"),auth=load("app/regional-auth.ts"),maintenance=load("app/maintenance-auth.ts"),types=load("app/regional-types.ts"),pdf=load("app/regional/report-pdf.ts");
 const salt=crypto.randomBytes(16),pin="4826";
 const config=JSON.stringify({salt:salt.toString("base64url"),hash:crypto.scryptSync(pin,salt,64).toString("base64url"),signingKey:crypto.randomBytes(32).toString("base64url")});
 process.env.REGIONAL_LEADERSHIP_AUTH=config;process.env.MAINTENANCE_MANAGER_AUTH=config;
 const origin="https://stadiumops.test",url=origin+"/api/regional",account=types.ACTIVE_ACCOUNT;
 const authReq=(body,from=origin,ip="local")=>new next.NextRequest(url+"/auth",{method:"POST",headers:{origin:from,"content-type":"application/json","x-vercel-forwarded-for":ip},body:JSON.stringify(body)});
 assert.equal((await api.GET(new next.NextRequest(url+"/visits?account="+account))).status,401);
 assert.equal((await authApi.POST(authReq({action:"login",pin}, "https://other.test"))).status,403);
 assert.equal((await authApi.POST(authReq({action:"login",pin:"0000"}))).status,401);
 const unlocked=await authApi.POST(authReq({action:"login",pin}));assert.equal(unlocked.status,200);
 const cookie=unlocked.headers.get("set-cookie").split(";")[0],session=unlocked.cookies.get(auth.REGIONAL_AUTH_COOKIE).value;
 assert.match(unlocked.headers.get("set-cookie"),/HttpOnly/i);assert.match(unlocked.headers.get("set-cookie"),/Secure/i);
 assert.ok(auth.validRegionalSession(session));assert.ok(!auth.validRegionalSession(maintenance.newMaintenanceSession()));assert.ok(!maintenance.validMaintenanceSession(session));
 for(let i=0;i<5;i++)assert.equal((await authApi.POST(authReq({action:"login",pin:"0000"},origin,"blocked"))).status,401);
 assert.equal((await authApi.POST(authReq({action:"login",pin},origin,"blocked"))).status,429);
 const get=(query="",c=cookie)=>new next.NextRequest(url+"/visits?account="+account+query,{headers:{cookie:c}});
 const json=(body,from=origin,c=cookie)=>new next.NextRequest(url+"/visits",{method:"POST",headers:{origin:from,cookie:c,"content-type":"application/json"},body:JSON.stringify({account,...body})});
 const id=String(9999999999999-Date.now())+"-"+crypto.randomUUID(),itemId=crypto.randomUUID();
 assert.equal((await api.POST(json({action:"create",id,title:"Test Visit",lead:"Regional Chef"},origin,""))).status,401);
 assert.equal((await api.POST(json({action:"create",id,title:"Test Visit",lead:"Regional Chef"},"https://other.test"))).status,403);
 let r=await api.POST(json({action:"create",id,title:"Test Visit",lead:"Regional Chef"}));assert.equal(r.status,200);let visit=(await r.json()).visit;assert.equal(visit.revision,0);
 assert.equal((await api.POST(json({action:"submit",id,revision:0}))).status,400);
 const {createCanvas}=require("@napi-rs/canvas"),canvas=createCanvas(400,300);const ctx=canvas.getContext("2d");ctx.fillStyle="#a53828";ctx.fillRect(0,0,400,300);ctx.fillStyle="#f4cf99";ctx.fillRect(70,70,260,160);const image=canvas.toBuffer("image/jpeg");
 const payload={food:"Chicken Tenders",location:"115 West Nest",taster:"Test Chef",notes:"Served hot and crisp. Great presentation."};
 const save=(fields={},hasPhoto=true,revision=0,item=itemId)=>{const f=new FormData();for(const [k,v] of Object.entries({id,itemId:item,account,revision:String(revision),...payload,...fields}))f.set(k,v);if(hasPhoto)f.set("photo",new Blob([image],{type:"image/jpeg"}),"food.jpg");return api.POST(new next.NextRequest(url+"/visits",{method:"POST",headers:{origin,cookie},body:f}));};
 assert.equal((await save({location:""},false)).status,400);
 r=await save();assert.equal(r.status,200);visit=(await r.json()).visit;assert.equal(visit.items.length,1);assert.equal(visit.items[0].photo,true);assert.equal(visit.revision,1);assert.ok(!("photoHash" in visit.items[0]));
 r=await save();assert.equal(r.status,200);assert.equal((await r.json()).visit.revision,1);
 const second=crypto.randomUUID();
 assert.equal((await save({food:"French Fries"},false,0,second)).status,409);
 r=await save({food:"French Fries",notes:"Well seasoned."},false,1,second);assert.equal(r.status,200);visit=(await r.json()).visit;assert.equal(visit.items.length,2);
 r=await save({notes:"Updated tasting notes."},false,2);assert.equal(r.status,200);visit=(await r.json()).visit;assert.equal(visit.items[0].photo,true);assert.equal(visit.items[0].notes,"Updated tasting notes.");
 const getPhoto=(c=cookie)=>new next.NextRequest(url+"/photo?visit="+id+"&item="+itemId,{headers:{cookie:c}});
 assert.equal((await photoApi.GET(getPhoto(""))).status,401);const photo=await photoApi.GET(getPhoto());assert.equal(photo.status,200);assert.deepEqual(Buffer.from(await photo.arrayBuffer()),image);
 r=await api.GET(get("&q=west%20nest"));assert.equal(r.status,200);assert.equal((await r.json()).visits.length,1);
 r=await api.POST(json({action:"submit",id,revision:3}));assert.equal(r.status,200);visit=(await r.json()).visit;assert.ok(visit.submittedAt);assert.equal(visit.revision,4);
 assert.equal((await save({},false,4)).status,409);
 assert.equal((await api.POST(json({action:"submit",id,revision:3}))).status,200);
 assert.equal((await api.GET(get("&id="+id))).status,200);
 assert.equal((await api.GET(new next.NextRequest(url+"/visits?account=state-farm-arena",{headers:{cookie}}))).status,404);
 const originalFetch=global.fetch;global.fetch=async()=>new Response(image,{status:200,headers:{"Content-Type":"image/jpeg"}});
 const report=await pdf.buildVisitPdf(visit);assert.equal(report.type,"application/pdf");assert.ok(report.size>1000);
 const {PDFDocument}=require("pdf-lib"),bytes=await report.arrayBuffer();const doc=await PDFDocument.load(bytes);assert.ok(doc.getPageCount()>=1);
 // A long note must never make the PDF generator fail or cut off the subsequent item.
 const long={...visit,items:[{...visit.items[0],notes:"Taste and presentation. ".repeat(90)},{...visit.items[1],notes:"Final item notes."}]};
 const longPdf=await pdf.buildVisitPdf(long);assert.ok((await PDFDocument.load(await longPdf.arrayBuffer())).getPageCount()>=2);
 if(process.env.REGIONAL_TEST_PDF)fs.writeFileSync(process.env.REGIONAL_TEST_PDF,Buffer.from(bytes));global.fetch=originalFetch;
 assert.equal((await authApi.POST(authReq({action:"logout"}))).status,200);
 console.log("PASS: Regional authentication, independent PIN session, attempt throttling, private visit draft and optional photo, idempotent save, concurrency conflict, search, immutable submitted visit, report PDF with photo, multi-page notes, logout.");
})().catch(e=>{console.error(e);process.exitCode=1;});
