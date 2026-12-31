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
 const api=load("app/api/regional/ipoe/route.ts"),photoApi=load("app/api/regional/ipoe/photo/route.ts"),auth=load("app/regional-auth.ts"),model=load("app/ipoe-model.ts"),{IPOE_TEMPLATE:t}=load("app/ipoe-template.ts"),pdf=load("app/regional/ipoe/report-pdf.ts");
 const salt=crypto.randomBytes(16);process.env.REGIONAL_LEADERSHIP_AUTH=JSON.stringify({salt:salt.toString("base64url"),hash:crypto.scryptSync("4826",salt,64).toString("base64url"),signingKey:crypto.randomBytes(32).toString("base64url")});
 const cookie=auth.REGIONAL_AUTH_COOKIE+"="+auth.newRegionalSession(),origin="https://stadiumops.test",url=origin+"/api/regional/ipoe",account=model.IPOE_ACCOUNTS[0].id,id=model.newAuditId();
 assert.equal(t.checks.length,55);assert.deepEqual(t.pillars.map(p=>t.checks.filter(c=>c.pillar===p.id).length),[25,9,9,7,5]);assert.deepEqual(t.pillars.map(p=>p.weight),[.4,.15,.2,.15,.1]);assert.equal(t.gates.length,3);
 const get=(q="",c=cookie)=>new next.NextRequest(url+"?account="+account+q,{headers:{cookie:c}});
 const post=(body,c=cookie,from=origin)=>api.POST(new next.NextRequest(url,{method:"POST",headers:{origin:from,cookie:c,"content-type":"application/json"},body:JSON.stringify({id,account,...body})}));
 assert.equal((await api.GET(get("",""))).status,401);
 assert.equal((await api.GET(new next.NextRequest(url+"?account=state-farm-arena",{headers:{cookie}}))).status,404);
 assert.equal((await post({action:"create",period:"Test",reviewer:"Test Chef",auditDate:"2026-12-31"},"")).status,401);
 assert.equal((await post({action:"create",period:"Test",reviewer:"Test Chef",auditDate:"2026-12-31"},cookie,"https://other.test")).status,403);
 let r=await post({action:"create",period:"Test Game",reviewer:"Test Chef",auditDate:"2026-12-31"});assert.equal(r.status,200);let audit=(await r.json()).audit;
 assert.deepEqual(audit.answers,{});assert.equal(audit.mode,"binary");assert.equal(model.stats(audit,t).score,null);assert.equal((await post({action:"submit",revision:0})).status,400);
 const canvas=require("@napi-rs/canvas").createCanvas(320,240);const ctx=canvas.getContext("2d");ctx.fillStyle="#c54032";ctx.fillRect(0,0,320,240);const image=canvas.toBuffer("image/jpeg");
 const fail=t.checks.find(c=>c.pillar==="execution").id,failedGate=t.gates[0].id;
 const save=(key,completion,rev=audit.revision,photo=false,rating=null,notes="")=>{const f=new FormData();for(const [k,v] of Object.entries({id,account,key,revision:String(rev),answer:JSON.stringify({completion,rating,location:"Test stand",notes}),removePhoto:"false"}))f.set(k,v);if(photo)f.set("photo",new Blob([image],{type:"image/jpeg"}),"evidence.jpg");return api.POST(new next.NextRequest(url,{method:"POST",headers:{origin,cookie},body:f}));};
 assert.equal((await save(fail,"Yes",0,false,3)).status,400);
 for(const gate of t.gates){r=await save(gate.id,gate.id===failedGate?"Yes":"No");assert.equal(r.status,200);audit=(await r.json()).audit;}
 for(const c of t.checks){r=await save(c.id,c.id===fail?"No":"Yes",audit.revision,c.id===fail,null,c.id===fail?"Example evidence. ".repeat(90):"");assert.equal(r.status,200);audit=(await r.json()).audit;}
 const st=model.stats(audit,t);assert.equal(st.done,55);assert.equal(st.no,1);assert.equal(st.gate,"RED");assert.equal(st.status,"RED");assert.ok(Math.abs(st.score-(100-20/9))<1e-8);assert.ok(st.complete);assert.deepEqual(st.findingKeys,[fail,failedGate]);assert.equal(st.open,2);
 assert.equal((await save(fail,"Yes",0)).status,409);
 assert.ok(audit.answers[fail].photo);assert.ok(!("photoHash" in audit.answers[fail]));
 const getPhoto=(c=cookie)=>new next.NextRequest(url+"/photo?account="+account+"&id="+id+"&key="+fail,{headers:{cookie:c}});
 assert.equal((await photoApi.GET(getPhoto(""))).status,401);const photo=await photoApi.GET(getPhoto());assert.equal(photo.status,200);assert.deepEqual(Buffer.from(await photo.arrayBuffer()),image);
 r=await post({action:"submit",revision:audit.revision});assert.equal(r.status,200);audit=(await r.json()).audit;assert.ok(audit.submittedAt);
 assert.equal((await save(fail,"Yes")).status,409);
 assert.equal((await post({action:"action",revision:audit.revision,key:fail,details:{...model.emptyAction(),status:"Closed"}})).status,400);
 r=await post({action:"action",revision:audit.revision,key:fail,details:{...model.emptyAction(),status:"Closed",finding:"Test finding",action:"Corrected",owner:"Test Owner",validationDate:"2026-12-31",verifiedBy:"Test Manager",evidence:"Verified and documented"}});assert.equal(r.status,200);audit=(await r.json()).audit;assert.equal(model.stats(audit,t).open,1);assert.equal(model.stats(audit,t).status,"RED");
 r=await api.GET(get("&q=Test%20Game"));assert.equal(r.status,200);assert.equal((await r.json()).audits.length,1);
 r=await api.GET(get("&id="+id));assert.equal(r.status,200);assert.equal((await r.json()).audit.actions[fail].status,"Closed");
 const allYes={...audit,answers:Object.fromEntries([...t.checks.map(c=>[c.id,{...model.emptyAnswer(),completion:"Yes"}]),...t.gates.map(g=>[g.id,{...model.emptyAnswer(),completion:"No"}])])};assert.equal(model.stats(allYes,t).status,"COMPLETE");assert.equal(model.stats(allYes,t).score,100);
 const originalFetch=global.fetch;global.fetch=async()=>new Response(image,{status:200});const report=await pdf.buildIpoePdf(audit,t);assert.equal(report.type,"application/pdf");const bytes=await report.arrayBuffer();assert.ok((await require("pdf-lib").PDFDocument.load(bytes)).getPageCount()>2);if(process.env.IPOE_TEST_PDF)fs.writeFileSync(process.env.IPOE_TEST_PDF,Buffer.from(bytes));global.fetch=originalFetch;
 console.log("PASS: 55 checks, five pillar weights, RED gate override, correct weighted score, private photos, history, revision conflicts, locked submission, follow-up validation, PDF.");
})().catch(e=>{console.error(e);process.exitCode=1;});
