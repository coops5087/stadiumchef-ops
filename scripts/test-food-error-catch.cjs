const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),crypto=require("node:crypto");
const {BlobPreconditionFailedError,BlobNotFoundError}=require("@vercel/blob");
const next=require("next/server"),memory=new Map();
let sequence=0;
const mockBlob={
 BlobPreconditionFailedError,BlobNotFoundError,
 async head(name){const entry=memory.get(name);if(!entry)throw new BlobNotFoundError();return {etag:entry.etag};},
 // Simulate a download ETag that differs from the conditional-write version.
 async get(name){const entry=memory.get(name);return entry?{statusCode:200,stream:new Response(entry.bytes).body,blob:{etag:'"download-'+entry.etag+'"'}}:null;},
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
}(async()=>{
 const api=load("app/api/food-error-catches/route.ts"),authApi=load("app/api/food-error-catches/auth/route.ts"),photoApi=load("app/api/food-error-catches/photo/route.ts"),auth=load("app/food-error-catch-auth.ts"),maintenance=load("app/maintenance-auth.ts");
 const salt=crypto.randomBytes(16),pin="4826";
 process.env.MAINTENANCE_MANAGER_AUTH=JSON.stringify({salt:salt.toString("base64url"),hash:crypto.scryptSync(pin,salt,64).toString("base64url"),signingKey:crypto.randomBytes(32).toString("base64url")});
 const origin="https://stadiumops.test",url=origin+"/api/food-error-catches";
 const get=(path="",cookie="")=>new next.NextRequest(url+path,{headers:cookie?{cookie}:{}});
 const json=(body,from=origin,ip="local")=>new next.NextRequest(url+"/auth",{method:"POST",headers:{origin:from,"content-type":"application/json","x-vercel-forwarded-for":ip},body:JSON.stringify(body)});
 assert.equal((await api.GET(get())).status,401);
 assert.equal((await authApi.POST(json({action:"login",pin},"https://other.test"))).status,403);
 assert.equal((await authApi.POST(json({action:"login",pin:"abc"}))).status,400);
 assert.equal((await authApi.POST(json({action:"login",pin:"0000"}))).status,401);
 const unlocked=await authApi.POST(json({action:"login",pin}));
 assert.equal(unlocked.status,200);
 const cookie=unlocked.headers.get("set-cookie").split(";")[0];
 const value=unlocked.cookies.get(auth.CATCH_AUTH_COOKIE).value;
 assert.match(unlocked.headers.get("set-cookie"),/HttpOnly/i);assert.match(unlocked.headers.get("set-cookie"),/Secure/i);
 assert.equal(auth.validCatchSession(value),true);
 assert.equal(auth.validCatchSession(value,Date.now()+13*3600000),false);
 assert.equal(auth.validCatchSession(maintenance.newMaintenanceSession()),false);
 assert.equal(maintenance.validMaintenanceSession(value),false);
 assert.equal((await api.GET(get("",auth.CATCH_AUTH_COOKIE+"="+maintenance.newMaintenanceSession()))).status,401);
 for(let i=0;i<8;i++)assert.equal((await authApi.POST(json({action:"login",pin:"0000"},origin,"blocked"))).status,401);
 assert.equal((await authApi.POST(json({action:"login",pin},origin,"blocked"))).status,429);
 const bytes=Uint8Array.of(255,216,1,2,255,217);
 const input=(extra={})=>({id:crypto.randomUUID(),name:"Test Chef",location:"Test Kitchen",description:"Caught incorrect label before staging.",...extra});
 function submit(row,photo=false,from=origin,invalid=false){
  const form=new FormData();for(const [key,value] of Object.entries(row))form.set(key,value);
  if(photo)form.set("photo",new Blob([invalid?Uint8Array.of(1,2,3,4):bytes],{type:"image/jpeg"}),"test.jpg");
  return api.POST(new next.NextRequest(url,{method:"POST",headers:{origin:from},body:form}));
 }
 assert.equal((await submit(input({name:" "}))).status,400);
 assert.equal((await submit(input({location:""}))).status,400);
 assert.equal((await submit(input({description:""}))).status,400);
 assert.equal((await submit(input({description:"x".repeat(2001)}))).status,400);
 assert.equal((await submit(input(),false,"https://other.test")).status,403);
 assert.equal((await submit(input(),true,origin,true)).status,400);
 const a=input(),b=input({name:"Another Test Chef"});
 const [first,second]=await Promise.all([submit(a,true),submit(b)]);
 assert.equal(first.status,201);assert.equal(second.status,201);
 const receipt=await first.json();assert.deepEqual(Object.keys(receipt),["receipt"]);
 assert.deepEqual(Object.keys(receipt.receipt).sort(),["createdAt","id"]);assert.equal(receipt.receipt.id,a.id);
 assert.equal((await submit(a,true)).status,201);
 assert.equal((await submit({...a,description:"Changed"},true)).status,409);
 const listing=await api.GET(get("",cookie));assert.equal(listing.status,200);
 assert.match(listing.headers.get("cache-control"),/no-store/);
 const rows=(await listing.json()).records;
 assert.equal(rows.length,2);const found=rows.find(r=>r.id===a.id);
 assert.equal(found.name,a.name);assert.equal(found.location,a.location);assert.equal(found.description,a.description);assert.equal(found.photo,true);
 assert.ok(!("photoHash" in found));assert.equal(rows.find(r=>r.id===b.id).photo,false);
 assert.equal((await api.GET(get())).status,401);
 assert.equal((await photoApi.GET(get("/photo?id="+a.id))).status,401);
 const photo=await photoApi.GET(get("/photo?id="+a.id,cookie));assert.equal(photo.status,200);assert.equal(photo.headers.get("content-type"),"image/jpeg");
 assert.deepEqual(new Uint8Array(await photo.arrayBuffer()),bytes);
 assert.equal((await photoApi.GET(get("/photo?id="+b.id,cookie))).status,404);
 assert.ok([...memory.keys()].some(k=>k==="food-error-catches/reports.json"));
 assert.ok([...memory.keys()].some(k=>k.startsWith("food-error-catches/photos/"+a.id)));
 assert.equal((await authApi.POST(json({action:"logout"}))).status,200);
 console.log("PASS: Food Error Catch private report and optional photo submission, validation, concurrent persistence/idempotency, independent management sessions, shared PIN throttle, private retrieval, and logout.");
})().catch(e=>{console.error(e);process.exitCode=1;});
