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
 const api=load("app/api/maintenance/route.ts"),authApi=load("app/api/maintenance/auth/route.ts"),auth=load("app/maintenance-auth.ts"),photoApi=load("app/api/maintenance/photo/route.ts"),types=load("app/maintenance-types.ts");
 const salt=crypto.randomBytes(16),pin="4826";
 process.env.MAINTENANCE_MANAGER_AUTH=JSON.stringify({salt:salt.toString("base64url"),hash:crypto.scryptSync(pin,salt,64).toString("base64url"),signingKey:crypto.randomBytes(32).toString("base64url")});
 const url="https://stadiumops.test/api/maintenance",origin="https://stadiumops.test";
 const json=(method,body,path="",cookie="",from=origin,ip="test")=>new next.NextRequest(url+path,{method,headers:{origin:from,"content-type":"application/json","x-vercel-forwarded-for":ip,...(cookie?{cookie}:{})},body:JSON.stringify(body)});
 const get=(path="",cookie="")=>new next.NextRequest(url+path,{headers:cookie?{cookie}:{}});
 const login=(value,ip="test")=>authApi.POST(json("POST",{action:"login",pin:value},"/auth","",origin,ip));
 assert.equal((await api.GET(get())).status,401);
 assert.equal((await login("0000")).status,401);
 const unlocked=await login(pin);assert.equal(unlocked.status,200);
 const cookie=unlocked.headers.get("set-cookie").split(";")[0];
 assert.match(unlocked.headers.get("set-cookie"),/HttpOnly/i);assert.match(unlocked.headers.get("set-cookie"),/Secure/i);
 assert.equal(auth.validMaintenanceSession(unlocked.cookies.get(auth.MAINTENANCE_AUTH_COOKIE).value),true);
 assert.equal(auth.validMaintenanceSession(unlocked.cookies.get(auth.MAINTENANCE_AUTH_COOKIE).value,Date.now()+13*3600000),false);
 for(let i=0;i<8;i++)assert.equal((await login("0000","blocked")).status,401);
 assert.equal((await login(pin,"blocked")).status,429);
 assert.equal((await api.GET(get("",cookie))).status,200);
 const input=(extra={})=>({id:crypto.randomUUID(),location:"115 West Nest",equipment:"Fryer",description:"Broken thermostat",...extra});
 const bytes=Uint8Array.from([255,216,1,2,255,217]);
 const create=(row,withPhoto=false,from=origin,bad=false)=>{
  const form=new FormData();Object.entries(row).forEach(([k,v])=>form.set(k,v));
  if(withPhoto)form.set("photo",new Blob([bad?Uint8Array.of(1,2,3,4):bytes],{type:"image/jpeg"}),"photo.jpg");
  return api.POST(new next.NextRequest(url,{method:"POST",headers:{origin:from},body:form}));
 };
 assert.equal((await create(input({location:""}))).status,400);
 assert.equal((await create(input({area:"Unknown"}))).status,400);
 assert.equal((await create(input(),true,origin,true)).status,400);
 assert.equal((await create(input(),false,"https://elsewhere.test")).status,403);
 const a=input(),b=input({equipment:"Combi oven"});
 const [first,second]=await Promise.all([create(a,true),create(b)]);
 assert.equal(first.status,201);assert.equal(second.status,201);
 const receipt=await first.json();assert.deepEqual(Object.keys(receipt),["receipt"]);assert.deepEqual(Object.keys(receipt.receipt).sort(),["createdAt","id"]);
 assert.equal((await create(a,true)).status,201);
 assert.equal((await create({...a,description:"Changed"},true)).status,409);
 const list=async()=> (await(await api.GET(get("",cookie))).json()).records;
 let rows=await list();assert.equal(rows.length,2);assert.equal(rows.find(x=>x.id===a.id).photo,true);assert.ok(!("photoHash" in rows[0]));
 assert.equal((await photoApi.GET(get("/photo?id="+a.id))).status,401);
 const photo=await photoApi.GET(get("/photo?id="+a.id,cookie));assert.equal(photo.status,200);assert.deepEqual(new Uint8Array(await photo.arrayBuffer()),bytes);
 assert.equal((await photoApi.GET(get("/photo?id="+b.id,cookie))).status,404);
 const patch=(id,status,c=cookie)=>api.PATCH(json("PATCH",{id,status,by:"Manager",note:"Checked"},"",c));
 assert.equal((await patch(a.id,"fixed","")).status,401);
 assert.equal((await patch(a.id,"progress")).status,400);
 assert.equal((await patch(a.id,"fixed")).status,200);
 assert.equal((await patch(a.id,"fixed")).status,200);
 assert.equal((await patch(a.id,"progress")).status,400);
 assert.equal((await patch(b.id,"fixed")).status,200);
 rows=await list();const fixed=rows.find(x=>x.id===a.id);assert.equal(fixed.status,"fixed");assert.equal(fixed.updates.length,2);assert.equal(fixed.updates.at(-1).by,"Manager");assert.equal(types.summarize(rows).percent,100);
 // A cached old form and a previously in-progress record must remain usable.
 const legacy=input({area:"Suites",location:"S2 Kitchen",equipment:"Oven"});
 assert.equal((await create(legacy)).status,201);
 const ledger=memory.get("maintenance-requests/work-orders.json"),stored=JSON.parse(ledger.bytes.toString());
 const old=stored.records.find(x=>x.id===legacy.id);
 old.status="progress";old.updates.push({status:"progress",at:new Date().toISOString(),by:"Earlier manager",note:"Work started earlier"});
 memory.set("maintenance-requests/work-orders.json",{bytes:Buffer.from(JSON.stringify(stored)),etag:String(++sequence)});
 rows=await list();const legacyView=rows.find(x=>x.id===legacy.id);
 assert.equal(legacyView.status,"open");assert.equal(legacyView.location,"Suites · S2 Kitchen");assert.equal(legacyView.updates.at(-1).note,"Work started earlier");assert.equal(types.summarize(rows).open,1);
 assert.equal((await patch(legacy.id,"fixed")).status,200);
 rows=await list();assert.equal(rows.find(x=>x.id===legacy.id).updates.length,3);assert.equal(types.summarize(rows).fixed,3);
 assert.match(types.csv(rows),/Work started/);assert.doesNotMatch(types.csv(rows),/Specific location|In progress/i);
 assert.match(types.csv(rows),/Fixed/);assert.ok(types.csv([{...fixed,description:"=HYPERLINK(1)"}]).includes("'=HYPERLINK"));
 assert.equal((await authApi.POST(json("POST",{action:"logout"},"/auth",cookie))).status,200);
 console.log("Maintenance tests passed: protected APIs/photos, PIN throttle, duplicate/concurrent reports, status transitions, timestamps, analysis and CSV.");
})().catch(e=>{console.error(e);process.exitCode=1;});

