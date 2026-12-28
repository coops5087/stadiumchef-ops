const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),crypto=require("node:crypto");
const {BlobPreconditionFailedError,BlobNotFoundError}=require("@vercel/blob");
const next=require("next/server"),webpush=require("web-push"),memory=new Map(),afterJobs=[],notifications=[];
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
  if(name==="next/server")return {...next,after:job=>afterJobs.push(job)};
  if(name==="web-push")return {...webpush,sendNotification:async(subscription,body,options)=>{webpush.generateRequestDetails(subscription,body,options);notifications.push(JSON.parse(body));}};
  if(name.startsWith(".")){let p=path.resolve(path.dirname(abs),name);if(!fs.existsSync(p))p+=".ts";return load(p);}
  return require(name);
 }
 new Function("require","module","exports",code)(localRequire,mod,mod.exports);return mod.exports;
}
(async()=>{
 const types=load("app/backup-product-types.ts"),model=load("app/backup-product-model.ts"),store=load("app/backup-product-store.ts"),api=load("app/api/backup-product-requests/route.ts"),push=load("app/backup-product-push.ts"),pushApi=load("app/api/backup-product-requests/push/[action]/route.ts");
 const auth=load("app/backup-fulfillment-auth.ts"),authApi=load("app/api/backup-product-requests/auth/route.ts");
 const testPin="4826",salt=crypto.randomBytes(16);
 process.env.BACKUP_FULFILLMENT_AUTH=JSON.stringify({salt:salt.toString("base64url"),hash:crypto.scryptSync(testPin,salt,64).toString("base64url"),signingKey:crypto.randomBytes(32).toString("base64url")});
 const date=types.backupDate(),endpoint="https://stadiumops.test/api/backup-product-requests";
 const req=(body,url=endpoint,origin="https://stadiumops.test",cookie="",ip="test")=>new next.NextRequest(url,{method:"POST",headers:{origin,"Content-Type":"application/json","x-vercel-forwarded-for":ip,...(cookie?{cookie}:{})},body:JSON.stringify(body)});
 const get=(date,cookie="")=>new next.NextRequest(endpoint+"?date="+encodeURIComponent(date),{headers:cookie?{cookie}:{}});
 const login=(pin,ip="test")=>authApi.POST(req({action:"login",pin},endpoint+"/auth","https://stadiumops.test","",ip));
 assert.equal((await api.GET(get(date))).status,401);
 assert.equal((await login("0000")).status,401);
 const unlocked=await login(testPin);
 assert.equal(unlocked.status,200);
 const setCookie=unlocked.headers.get("set-cookie");
 assert.match(setCookie,/HttpOnly/i);assert.match(setCookie,/Secure/i);assert.match(setCookie,/SameSite=Lax/i);
 const cookie=setCookie.split(";")[0],session=unlocked.cookies.get(auth.BACKUP_AUTH_COOKIE).value;
 const manager=(body)=>req(body,endpoint,"https://stadiumops.test",cookie);
 assert.equal(auth.validBackupSession(session),true);
 assert.equal(auth.validBackupSession(session+"x"),false);
 assert.equal(auth.validBackupSession(session,Date.now()+13*3600000),false);
 assert.equal((await api.GET(get(date,auth.BACKUP_AUTH_COOKIE+"=fake"))).status,401);
 assert.equal((await authApi.POST(req({action:"login",pin:testPin},endpoint+"/auth","https://other.test"))).status,403);
 for(let i=0;i<8;i++)assert.equal((await login("0000","blocked-test")).status,401);
 assert.equal((await login(testPin,"blocked-test")).status,429);
 assert.equal((await api.GET(get(date,cookie))).status,200);
 const data=(changes={})=>({action:"request",id:crypto.randomUUID(),date,product:"Chicken Tenders",location:"115 West Nest",quantity:2,unit:"Cases",requester:"Stand Chef",note:"Test only",...changes});
 assert.equal(types.BACKUP_PRODUCTS.length,7);assert.equal(types.BACKUP_LOCATIONS.length,6);
 assert.ok(types.BACKUP_PRODUCTS.includes("Chicken Wings"));
 assert.equal(model.parseBackupCreate(data({product:"Chicken Wings"})).product,"Chicken Wings");
 assert.throws(()=>model.parseBackupCreate(data({product:"Chicken"})),/Choose a product/);
 assert.throws(()=>model.parseBackupCreate(data({product:"Wings"})),/Choose a product/);
 assert.equal(types.validBackupDate("2026-02-30"),false);
 assert.equal((await api.GET(get(date,cookie))).status,200);
 assert.equal((await api.POST(req(data({product:"Unknown"})))).status,400);
 assert.equal((await api.POST(req(data({quantity:-2})))).status,400);
 assert.equal((await api.POST(req(data(),endpoint,"https://other.test"))).status,403);
 assert.equal((await api.GET(get("2026-02-30",cookie))).status,400);
 process.env.BACKUP_REQUEST_VAPID_KEYS=JSON.stringify(webpush.generateVAPIDKeys());
 const config=await pushApi.GET(new next.NextRequest(endpoint+"/push/config"),{params:Promise.resolve({action:"config"})});
 assert.equal(config.status,200);assert.equal((await config.json()).publicKey.length,87);
 const userKey=crypto.createECDH("prime256v1");userKey.generateKeys();
 const subscription={endpoint:"https://web.push.apple.com/test-notification",keys:{p256dh:userKey.getPublicKey().toString("base64url"),auth:crypto.randomBytes(16).toString("base64url")}};
 const subscribe=(value,action="subscribe")=>pushApi.POST(req(value,endpoint+"/push/"+action),{params:Promise.resolve({action})});
 assert.equal((await subscribe({...subscription,endpoint:"https://evil.test/request"})).status,400);
 assert.equal((await subscribe(subscription)).status,200);
 assert.equal((await subscribe(subscription)).status,200);
 const a=data(),b=data({product:"French Fries",location:"ATL Grill",quantity:3});
 const [first,second]=await Promise.all([api.POST(req(a)),api.POST(req(b))]);
 assert.equal(first.status,201);assert.equal(second.status,201);
 const firstBody=await first.json();assert.deepEqual(Object.keys(firstBody),["receipt"]);
 assert.deepEqual(Object.keys(firstBody.receipt).sort(),["date","id","location","product","quantity","requestedAt","unit"].sort());
 assert.equal(firstBody.receipt.id,a.id);
 assert.equal((await api.GET(get(date))).status,401);
 assert.equal((await(await api.GET(get(date,cookie))).json()).records.length,2);
 assert.equal((await store.backupRequests(date)).length,2);
 assert.equal((await api.POST(req(a))).status,201);
 assert.equal((await store.backupRequests(date)).length,2);
 assert.equal(afterJobs.length,2);
 const stage=(action,actor,source)=>({action,id:a.id,date,actor,source});
 assert.equal((await api.POST(req(stage("push","Public user","Freezer")))).status,401);
 assert.equal((await api.POST(req(stage("deliver","Public user")))).status,401);
 assert.equal((await api.POST(manager(stage("deliver","Receiver")))).status,409);
 const pushes=await Promise.all([api.POST(manager(stage("push","Warehouse Chef","Freezer"))),api.POST(manager(stage("push","Other Picker","Cooler")))]);
 assert.deepEqual(pushes.map(r=>r.status).sort(),[200,409]);
 const pushing=(await store.backupRequests(date)).find(r=>r.id===a.id);
 assert.equal(pushing.status,"pushing");assert.ok(pushing.pushedBy);
 assert.equal((await api.POST(manager(stage("push",pushing.pushedBy,pushing.source)))).status,200);
 assert.equal(afterJobs.length,3);
 assert.equal((await api.POST(manager(stage("deliver","Receiver")))).status,200);
 assert.equal((await api.POST(manager(stage("deliver","Receiver")))).status,200);
 assert.equal(afterJobs.length,4);
 const done=(await store.backupRequests(date)).find(r=>r.id===a.id);
 assert.equal(done.status,"delivered");assert.equal(done.deliveredBy,"Receiver");assert.ok(done.deliveredAt);
 const publicRetry=await(await api.POST(req(a))).json();
 assert.deepEqual(Object.keys(publicRetry),["receipt"]);assert.equal(publicRetry.receipt.status,undefined);assert.equal(publicRetry.receipt.pushedBy,undefined);
 const logout=await authApi.POST(req({action:"logout"},endpoint+"/auth","https://stadiumops.test",cookie));
 assert.equal(logout.status,200);assert.match(logout.headers.get("set-cookie"),/Max-Age=0/i);
 for(const job of afterJobs.splice(0))await job();
 assert.equal(notifications.length,4);
 assert.ok(notifications.some(n=>n.title==="Backup Product Requested"&&n.body.includes("115 West Nest")&&!n.body.includes("Stand Chef")));
 assert.ok(notifications.some(n=>n.title==="Backup Product On the Way"));
 assert.ok(notifications.some(n=>n.title==="Backup Product Delivered"&&n.url.includes("stage=delivered")&&n.url.includes(a.id)));
 assert.equal((await subscribe({endpoint:subscription.endpoint},"unsubscribe")).status,200);
 await push.notifyBackupRequest(done);assert.equal(notifications.length,4);
 assert.ok([...memory.keys()].every(key=>key.startsWith("concessions-backup-product-requests/")));
 console.log("PASS: differing download/write versions, public receipt isolation, server-protected reads and transitions, signed PIN session, durable throttling, logout, concurrency, idempotent retries, audit history, subscription and notification fanout.");
})().catch(err=>{console.error(err);process.exitCode=1;});

