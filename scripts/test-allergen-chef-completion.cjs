const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),crypto=require("node:crypto");
const {NextRequest}=require("next/server");
const files=new Map(),root=path.resolve("app");
let state,version=1,writes=0,conflict=false;
class BlobPreconditionFailedError extends Error{}
class BackupError extends Error{}
const fakeModules={
 "server-only":{},
 "@vercel/blob":{BlobPreconditionFailedError,put:async(name,body,opts)=>{
   assert.equal(name,"suites-allergen-chef-demo/state.json");assert.equal(opts.access,"private");
   if(conflict){conflict=false;version++;throw new BlobPreconditionFailedError();}
   if(opts.ifMatch!==String(version))throw new BlobPreconditionFailedError();
   state=JSON.parse(body);version++;writes++;
 }},
 "web-push":{},
};
const mocks={
 "backup-product-push.ts":{cleanSubscription:s=>s,pushKeys:()=>null},
 "backup-blob-version.ts":{readBackupBlobForWrite:async()=>({data:structuredClone(state),etag:String(version)}),pauseBackupRetry:async()=>{}},
 "backup-product-model.ts":{BackupError},
 "maintenance-auth.ts":{},
};
function load(file){
 if(files.has(file))return files.get(file).exports;
 if(mocks[path.basename(file)])return mocks[path.basename(file)];
 const mod={exports:{}};files.set(file,mod);
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function("module","exports","require",code)(mod,mod.exports,name=>name in fakeModules?fakeModules[name]:name.startsWith(".")?load(path.resolve(path.dirname(file),name+".ts")):require(name));
 return mod.exports;
}
(async()=>{
 process.env.MAINTENANCE_MANAGER_AUTH=JSON.stringify({signingKey:crypto.randomBytes(32).toString("base64url")});
 const {newChefDemoSession,CHEF_DEMO_COOKIE}=load(path.join(root,"allergen-chef-auth.ts"));
 const {parseChefPage}=load(path.join(root,"allergen-chef-model.ts"));
 const {menuEntries}=load(path.join(root,"suites/menu-allergens/menu-data.ts"));
 const {POST,GET}=load(path.join(root,"api/suites/allergen-chef/[action]/route.ts"));
 const now=Date.now()-30000,first=parseChefPage({id:crypto.randomUUID(),itemId:menuEntries[0].id,suite:"297",notes:"Demo allergy question"},now);
 const other=parseChefPage({id:crypto.randomUUID(),itemId:menuEntries[1].id,suite:"187",notes:"Another demo question"},now+1000);
 state={recipient:null,pages:[first,other]};
 const origin="https://stadiumops-app.vercel.app",cookie=CHEF_DEMO_COOKIE+"="+newChefDemoSession();
 const req=(action,body,authorized=true,source=origin)=>new NextRequest(origin+"/api/suites/allergen-chef/"+action,{method:"POST",headers:{"content-type":"application/json",origin:source,...authorized?{cookie}:{}},body:JSON.stringify(body)});
 const call=(action,body,authorized,source)=>POST(req(action,body,authorized,source),{params:Promise.resolve({action})});
 const input={id:first.id,chefNotes:"Visited suite; confirmed question and next steps.",completedAt:1};
 assert.equal((await call("complete",input,false)).status,401);
 assert.equal((await call("complete",input,true,"https://evil.example")).status,403);
 assert.equal((await call("complete",{id:first.id,chefNotes:"x".repeat(1001)},true)).status,400);
 assert.equal(writes,0);
 conflict=true;
 const res=await call("complete",input,true);
 assert.equal(res.status,200);
 const saved=(await res.json()).page;
 assert.equal(saved.chefNotes,input.chefNotes);
 assert.equal(saved.notes,first.notes);
 assert.ok(saved.completedAt>=now+30000);
 assert.equal(writes,1);
 const retry=await call("complete",{...input,chefNotes:"Do not overwrite"},true);
 assert.equal(retry.status,200);
 assert.deepEqual((await retry.json()).page,saved);
 assert.equal(writes,1);
 const status=await GET(new NextRequest(origin+"/api/suites/allergen-chef/status",{headers:{cookie}}),{params:Promise.resolve({action:"status"})});
 assert.equal(status.status,200);
 const result=await status.json();
 assert.deepEqual(result.pages.find(p=>p.id===first.id),saved);
 assert.equal(result.pages.find(p=>p.id===other.id).completedAt,undefined);
 const locked=await GET(new NextRequest(origin+"/api/suites/allergen-chef/status"),{params:Promise.resolve({action:"status"})});
 assert.deepEqual(await locked.json(),{unlocked:false});
 console.log("PASS: authenticated completion API, cross-origin rejection, private CAS write and retry, duplicate completion idempotency, retained active record and protected history.");
})().catch(error=>{console.error(error);process.exitCode=1;});
