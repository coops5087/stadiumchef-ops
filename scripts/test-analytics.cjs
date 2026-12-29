const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),crypto=require("node:crypto");
const {BlobPreconditionFailedError,BlobNotFoundError}=require("@vercel/blob");
const next=require("next/server"),webpush=require("web-push"),memory=new Map(),afterJobs=[],notifications=[];
let sequence=0;
const mockBlob={
 BlobPreconditionFailedError,BlobNotFoundError,
 async head(name){const entry=memory.get(name);if(!entry)throw new BlobNotFoundError();return {etag:entry.etag};},
 // Simulate a download ETag that differs from the conditional-write version.
 async get(name){const entry=memory.get(name);return entry?{statusCode:200,stream:new Response(entry.bytes).body,blob:{etag:'"download-'+entry.etag+'"'}}:null;},
 async list({prefix="",cursor,limit=1000}={}){const names=[...memory.keys()].filter(x=>x.startsWith(prefix)).sort();const start=cursor?Number(cursor):0;const selected=names.slice(start,start+limit);return {blobs:selected.map(pathname=>({pathname})),hasMore:start+limit<names.length,cursor:start+limit<names.length?String(start+limit):undefined};},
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
  if(name==="next/server")return {...next,after:job=>afterJobs.push(job)};
  if(name==="web-push")return {...webpush,sendNotification:async(subscription,body,options)=>{webpush.generateRequestDetails(subscription,body,options);notifications.push(JSON.parse(body));}};
  if(name.startsWith(".")){let p=path.resolve(path.dirname(abs),name);if(!fs.existsSync(p))p+=".ts";return load(p);}
  return require(name);
 }
 new Function("require","module","exports",code)(localRequire,mod,mod.exports);return mod.exports;
}

(async()=>{
 const types=load("app/analytics-types.ts"),store=load("app/analytics-store.ts"),api=load("app/api/analytics/route.ts"),auth=load("app/one-sheet-auth.ts");
 process.env.ONE_SHEET_OWNER_PASSWORD_HASH="test-only-secret";
 const endpoint="https://stadiumops.test/api/analytics";
 const cookie=auth.OWNER_COOKIE+"="+auth.newOwnerSession();
 const request=(batch,origin="https://stadiumops.test",headers={})=>new next.NextRequest(endpoint,{method:"POST",headers:{origin,"Content-Type":"application/json",...headers},body:JSON.stringify(batch)});
 const read=(session="",query="?range=30")=>new next.NextRequest(endpoint+query,{headers:session?{cookie:session}:{}});
 const device=crypto.randomUUID(),batch=()=>({device,id:crypto.randomUUID(),home:true,counts:{open:1,"click:suites":2,"task:warehouse-delivery":1}});
 const b=batch();
 assert.equal((await api.GET(read())).status,401);
 assert.equal((await api.GET(read("stadium_one_sheet_owner=forged"))).status,401);
 assert.equal((await api.POST(request(b,"https://elsewhere.test"))).status,403);
 assert.equal((await api.POST(request({...b,name:"Private staff name"}))).status,400);
 assert.equal((await api.POST(request({...b,counts:{"click:https://secret.example/key":1}}))).status,400);
 assert.equal((await api.POST(request({...b,counts:{open:2}}))).status,400);
 assert.equal((await api.POST(request({...b,counts:{"click:suites":26}}))).status,400);
 assert.equal((await(await api.POST(request(b,undefined,{"Sec-GPC":"1"}))).json()).result,"opted-out");
 assert.equal(memory.size,0);
 assert.equal((await(await api.POST(request(b))).json()).result,"saved");
 assert.equal((await(await api.POST(request(b))).json()).result,"duplicate");
 assert.ok([...memory.values()].every(x=>!x.bytes.toString().includes(device)));
 const concurrency=await Promise.all([api.POST(request(batch())),api.POST(request(batch()))]);
 assert.deepEqual(await Promise.all(concurrency.map(async r=>(await r.json()).result)),["saved","saved"]);
 const report=await(await api.GET(read(cookie))).json();
 assert.equal(report.unique,1);assert.equal(report.home,1);assert.equal(report.opens,3);assert.equal(report.clicks,6);assert.equal(report.taskTotal,3);assert.equal(report.monthEvents,12);assert.equal(report.newUsers,1);
 assert.ok(!JSON.stringify(report).includes(device));assert.equal(report.features[0].id,"suites");
 const another=crypto.randomUUID();
 const yesterday=types.offsetDay(types.dayKey(),-1);
 assert.equal(await store.writeAnalytics({device:another,id:crypto.randomUUID(),home:false,counts:{open:1}},yesterday),"saved");
 assert.equal(await store.writeAnalytics({device:another,id:crypto.randomUUID(),home:true,counts:{open:1,"click:warehouse":1}}),"saved");
 const today=types.dayKey();
 const custom=await(await api.GET(read(cookie,"?range=custom&from="+today+"&to="+today))).json();
 assert.equal(custom.unique,2);assert.equal(custom.home,2);assert.equal(custom.returning,1);assert.equal(custom.newUsers,1);assert.equal(custom.lifetimeUnique,2);assert.equal(custom.lifetimeHome,2);
 assert.equal((await api.GET(read(cookie,"?range=custom&from=banana&to="+today))).status,400);
 const month=today.slice(0,7),row={v:1,month,shard:0,total:types.PER_SHARD_CAP-1,days:{}};
 const capTest=store.addBatch(row,today,"test",b);
 assert.equal(capTest.result,"month-limit");assert.equal(capTest.ledger.total,types.PER_SHARD_CAP-1);
 let perDay={v:1,month,shard:0,total:0,days:{}};
 for(let i=0;i<4;i++){const result=store.addBatch(perDay,today,"test",{...b,id:crypto.randomUUID(),counts:{"click:suites":25}});assert.equal(result.result,"saved");perDay=result.ledger;}
 assert.equal(store.addBatch(perDay,today,"test",b).result,"day-limit");
 assert.equal(types.MONTH_CAP,50000);
 assert.ok([...memory.keys()].every(x=>x.startsWith("stadiumops-analytics/v1/")));
 console.log("PASS: owner-only reports, public input whitelist, cross-origin and GPC safeguards, pseudonymous IDs, batch idempotency, concurrent saves, adoption and ranges, daily and monthly caps.");
})().catch(e=>{console.error(e);process.exitCode=1;});
