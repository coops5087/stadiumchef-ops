const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const {PDFDocument,StandardFonts}=require("pdf-lib");
const {BlobPreconditionFailedError}=require("@vercel/blob");
const memory=new Map();let sequence=0;
const mockBlob={
 BlobPreconditionFailedError,
 async get(name){const entry=memory.get(name);if(!entry)return null;return {statusCode:200,stream:new Response(entry.bytes).body,blob:{etag:entry.etag,size:entry.bytes.byteLength}}},
 async put(name,data,options){const current=memory.get(name);if(options.ifMatch&&current?.etag!==options.ifMatch)throw new BlobPreconditionFailedError();if(current&&!options.allowOverwrite)throw Error("Already exists");const bytes=typeof data==="string"?Buffer.from(data):data instanceof File?Buffer.from(await data.arrayBuffer()):Buffer.from(data);memory.set(name,{bytes,etag:String(++sequence)});return {};},
 async del(names){for(const name of Array.isArray(names)?names:[names])memory.delete(name)}
};
const cache=new Map();
function load(file){
 const abs=path.resolve(file);if(cache.has(abs))return cache.get(abs);
 const source=fs.readFileSync(abs,"utf8"),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const mod={exports:{}};cache.set(abs,mod.exports);
 function localRequire(name){
  if(name==="server-only")return {};
  if(name==="@vercel/blob")return mockBlob;
  if(name.startsWith(".")){let p=path.resolve(path.dirname(abs),name);if(!fs.existsSync(p))p+=fs.existsSync(p+".ts")?".ts":".tsx";return load(p);}
  return require(name);
 }
 new Function("require","module","exports",code)(localRequire,mod,mod.exports);return mod.exports;
}
(async()=>{
 const types=load("app/staffing-grid-types.ts"),store=load("app/staffing-grid-store.ts"),render=load("app/staffing-grid-render.ts");
 assert.equal(types.validEventDate("2026-02-30"),false);
 assert.equal(types.validEventDate("2026-12-27"),true);
 const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);
 for(let i=0;i<4;i++){const page=pdf.addPage([792,612]);page.drawText("CONCESSIONS STAFFING GRID / PAGE "+(i+1),{x:40,y:550,font,size:18});for(let row=0;row<12;row++){page.drawText("Stand "+(row+1)+" / AM staffing / PM staffing",{x:40,y:510-row*32,font,size:12});}}
 const original=await pdf.save(),file=new File([original],"Staffing Grid.pdf",{type:"application/pdf"});
 const valid=await render.validateStaffingPdf(file);assert.equal(valid.pages,4);
 const images=await render.renderStaffingPages(valid.bytes,valid.pages);assert.equal(images.length,4);
 for(const png of images){assert.equal(png.subarray(1,4).toString(),"PNG");assert.ok(png.readUInt32BE(16)>=1600);}
 assert.deepEqual(await store.staffingGrids(),[]);
 function form(name,date,title){const f=new FormData();f.append("eventName",name);f.append("eventDate",date);f.append("title",title);f.append("file",file);return f;}
 const [a,b]=await Promise.all([store.publishStaffingGrid(form("Falcons vs Saints","2027-01-03","Main Grid")),store.publishStaffingGrid(form("Falcons vs Saints","2027-01-03","Premium Stands"))]);
 assert.notEqual(a.id,b.id);assert.equal(a.pageCount,4);assert.equal(b.pageCount,4);
 const c=await store.publishStaffingGrid(form("Atlanta United","2027-02-14","Concessions"));
 const list=await store.staffingGrids();assert.equal(list.length,3);assert.equal(list[0].id,c.id);
 assert.equal(types.gridGroupKey(a),types.gridGroupKey(b));
 assert.equal((await store.staffingGrid(a.id)).title,"Main Grid");
 const retrieved=await store.staffingGridFile(a,"pdf");assert.deepEqual(Buffer.from(await new Response(retrieved.stream).arrayBuffer()),Buffer.from(original));
 assert.ok(await store.staffingGridFile(a,"page-4"));assert.equal(await store.staffingGridFile(a,"page-5"),null);
 const bad=form("Bad","2027-02-31","Invalid");await assert.rejects(store.publishStaffingGrid(bad),/valid event date/);
 const fake=new FormData();fake.append("eventName","Bad");fake.append("eventDate","2027-01-01");fake.append("file",new File(["text"],"bogus.pdf",{type:"application/pdf"}));await assert.rejects(store.publishStaffingGrid(fake),/PDF/);
 assert.equal(await store.removeStaffingGrid(a.id),true);assert.equal(await store.staffingGrid(a.id),null);assert.equal((await store.staffingGrids()).length,2);
 assert.equal(await store.staffingGridFile(a,"pdf"),null);assert.equal(await store.removeStaffingGrid(a.id),false);
 const api=load("app/api/staffing-grids/route.ts"),assets=load("app/api/staffing-grids/[id]/[asset]/route.ts"),{NextRequest}=require("next/server");
 const endpoint="https://stadium-ops.test/api/staffing-grids";
 const req=new NextRequest(endpoint,{method:"POST",headers:{origin:"https://stadium-ops.test","x-vercel-forwarded-for":"test-ip"},body:form("Public Event","2027-03-04","Public upload")});
 const post=await api.POST(req);assert.equal(post.status,201);
 const published=(await post.json()).record;
 assert.equal((await api.GET()).status,200);
 const cross=new NextRequest(endpoint,{method:"POST",headers:{origin:"https://another.test"},body:form("Cross","2027-03-04","Other")});assert.equal((await api.POST(cross)).status,403);
 const unauth=new NextRequest(endpoint,{method:"DELETE",headers:{origin:"https://stadium-ops.test","Content-Type":"application/json"},body:JSON.stringify({id:published.id})});assert.equal((await api.DELETE(unauth)).status,403);
 const picture=await assets.GET(new Request(endpoint),{params:Promise.resolve({id:published.id,asset:"page-4"})});assert.equal(picture.status,200);assert.equal(picture.headers.get("Content-Type"),"image/png");
 assert.equal((await assets.GET(new Request(endpoint),{params:Promise.resolve({id:published.id,asset:"page-5"})})).status,404);
 const react=require("react"),{renderToStaticMarkup}=require("react-dom/server"),Library=load("app/concessions/staffing-grids/library.tsx").default;
 const html=renderToStaticMarkup(react.createElement(Library,{initial:await store.staffingGrids(),owner:false}));
 assert.match(html,/Staffing Grids/);assert.match(html,/Falcons vs Saints/);assert.match(html,/Public Event/);assert.match(html,/Choose|Upload staffing grid/);assert.doesNotMatch(html,/aria-label="Remove/);
 console.log("PASS: Four-page rendering, unchanged PDF, concurrent public uploads, event grouping, date validation, public read/upload API, restricted delete, page access, and library rendering.");
})().catch(e=>{console.error(e);process.exitCode=1});
