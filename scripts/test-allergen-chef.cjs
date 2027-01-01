const assert=require("node:assert/strict");
const fs=require("node:fs"),ts=require("typescript"),path=require("node:path"),crypto=require("node:crypto");
const cache=new Map();
function load(file){
 if(cache.has(file))return cache.get(file).exports;
 const mod={exports:{}};cache.set(file,mod);
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function("module","exports","require",code)(mod,mod.exports,name=>name==="server-only"?{}:name.startsWith(".")?load(path.resolve(path.dirname(file),name+".ts")):require(name));
 return mod.exports;
}
const {menuEntries}=load(path.resolve("app/suites/menu-allergens/menu-data.ts"));
const {parseChefPage,reserveChefPage,chefPageNotification,recentChefPages,chefPageHistory,CHEF_HISTORY_LIMIT,CHEF_INBOX_PATH,parseChefCompletion,completeChefPageRecord,chefPageIsComplete,CHEF_FOLLOWUP_NOTE_MAX}=load(path.resolve("app/allergen-chef-model.ts"));
const now=Date.now(), input={id:crypto.randomUUID(),itemId:menuEntries[0].id,suite:" S297 ",notes:" Can you confirm the sesame allergy? "};
const page=parseChefPage(input,now);
assert.equal(page.suite,"S297");assert.equal(page.itemName,menuEntries[0].name);assert.equal(page.notes,"Can you confirm the sesame allergy?");
for(const invalid of [{id:"bad"},{itemId:"bad"},{suite:""},{suite:"<evil>"},{notes:" "},{notes:"x".repeat(301)}])assert.throws(()=>parseChefPage({...input,...invalid},now));
for(const entry of menuEntries)assert.equal(parseChefPage({...input,itemId:entry.id},now).itemName,entry.name);
const r=reserveChefPage([],page,now);assert.equal(r.newPage,true);assert.equal(r.pages.length,1);
assert.equal(reserveChefPage(r.pages,page,now).newPage,false);
assert.throws(()=>reserveChefPage(r.pages,{...page,notes:"Changed"},now));
assert.throws(()=>reserveChefPage(r.pages,{...page,id:crypto.randomUUID()},now));
assert.equal(reserveChefPage(r.pages,{...page,id:crypto.randomUUID(),createdAt:now+3000},now+3000).newPage,true);
assert.equal(recentChefPages(r.pages,now+86400001).length,0);
const old={...page,id:crypto.randomUUID(),createdAt:now-86400001,status:"sent"};
assert.equal(chefPageHistory([old,page]).length,2);
assert.equal(reserveChefPage([old],page,now).pages.length,2);
assert.equal(reserveChefPage([old],old,now).newPage,false);
assert.equal(chefPageHistory(Array.from({length:CHEF_HISTORY_LIMIT+10},(_,i)=>({...page,createdAt:now-i}))).length,CHEF_HISTORY_LIMIT);
// Completion is independent of push delivery; archive the original request
// with server-controlled time and optional notes. A retry must not overwrite it.
const completion=parseChefCompletion({id:page.id,chefNotes:"  Discussed with suite and confirmed next steps.  ",completedAt:1});
assert.equal(completion.chefNotes,"Discussed with suite and confirmed next steps.");
assert.equal(chefPageIsComplete(page),false);
const done=completeChefPageRecord([page,old],completion,now+10000);
assert.equal(done.changed,true);
assert.equal(done.record.completedAt,now+10000);
assert.equal(done.record.chefNotes,completion.chefNotes);
assert.equal(done.record.notes,page.notes);
assert.equal(done.record.status,page.status);
assert.equal(done.pages.filter(chefPageIsComplete).length,1);
assert.equal(done.pages.filter(p=>!chefPageIsComplete(p)).length,1);
const twice=completeChefPageRecord(done.pages,{...completion,chefNotes:"Overwrite"},now+20000);
assert.equal(twice.changed,false);assert.equal(twice.record.completedAt,now+10000);assert.equal(twice.record.chefNotes,completion.chefNotes);
assert.equal(parseChefCompletion({id:page.id}).chefNotes,"");
assert.throws(()=>parseChefCompletion({id:page.id,chefNotes:"x".repeat(CHEF_FOLLOWUP_NOTE_MAX+1)}));
assert.throws(()=>parseChefCompletion({id:page.id,chefNotes:234}));
assert.throws(()=>parseChefCompletion({id:"bad"}));
assert.throws(()=>completeChefPageRecord([page],{id:crypto.randomUUID(),chefNotes:""}));
const archived=Array.from({length:CHEF_HISTORY_LIMIT},(_,i)=>({...done.record,id:crypto.randomUUID(),createdAt:now-i,completedAt:now+10000-i}));
const retained=chefPageHistory([...archived,old]);
assert.equal(retained.length,CHEF_HISTORY_LIMIT);
assert.ok(retained.some(p=>p.id===old.id),"old active page is not pruned to retain history");
const full=Array.from({length:CHEF_HISTORY_LIMIT},(_,i)=>({...page,id:crypto.randomUUID(),createdAt:now-86400000-i}));
assert.throws(()=>reserveChefPage(full,{...page,id:crypto.randomUUID()},now),/queue is full/);
console.log("PASS: chef completions, optional notes, server timestamps, immutable retries, active queue and history retention.");
const n=chefPageNotification(page);assert.equal(n.title,"FOOD ALLERGY ALERT");assert.equal(n.body,"Suite S297 · Demo\n"+page.itemName+"\n"+page.notes);assert.ok(n.url.endsWith(page.id));assert.equal(n.inboxUrl,CHEF_INBOX_PATH+"?chefPage="+page.id);
// Every valid suite, menu item and the longest allowed note fit in the
// outgoing payload without losing the suite or any note text.
for(const entry of menuEntries){
 const p=parseChefPage({...input,itemId:entry.id,suite:"1234567890123456",notes:"x".repeat(300)},now);
 const payload=chefPageNotification(p);
 assert.equal(payload.title,"FOOD ALLERGY ALERT");
 assert.equal(payload.body,"Suite "+p.suite+" · Demo\n"+entry.name+"\n"+p.notes);
 assert.ok(payload.body.length<=1000);
}
const {newChefDemoSession,validChefDemoSession,CHEF_DEMO_AGE}=load(path.resolve("app/allergen-chef-auth.ts"));
process.env.MAINTENANCE_MANAGER_AUTH=JSON.stringify({signingKey:crypto.randomBytes(32).toString("base64url")});
const token=newChefDemoSession(now);
assert.equal(validChefDemoSession(token,now),true);
assert.equal(validChefDemoSession(token,now+(CHEF_DEMO_AGE+1)*1000),false);
assert.equal(validChefDemoSession(token.slice(0,-1)+(token.endsWith("A")?"B":"A"),now),false);
assert.equal(validChefDemoSession(undefined,now),false);
console.log("PASS: all "+menuEntries.length+" menu items page correctly; validation, idempotency, throttling, notification payload, signed management sessions.");

// Exercise new-worker routing, old-notification compatibility and navigation.
const vm=require("node:vm");
(async()=>{
 const handlers={},origin="https://stadiumops-app.vercel.app";
 let notified,opened,navigated,focused=false,post,clients=[];
 const self={location:{origin},addEventListener:(name,fn)=>handlers[name]=fn,
  registration:{showNotification:async(title,options)=>{notified={title,options};}},
  clients:{matchAll:async()=>clients,openWindow:async url=>{opened=url;return null;}},
  skipWaiting:async()=>{}};
 vm.runInNewContext(fs.readFileSync("public/suites/chef-page-sw.js","utf8"),{self,URL,encodeURIComponent});
 const fire=async(name,event)=>{let work;handlers[name]({...event,waitUntil:p=>work=p});await work;};
 await fire("push",{data:{json:()=>n}});assert.equal(notified.options.data.url,n.inboxUrl);assert.equal(notified.title,n.title);assert.equal(notified.options.body,n.body);
 await fire("push",{data:{json:()=>({...n,inboxUrl:undefined})}});assert.equal(notified.options.data.url,n.inboxUrl);
 await fire("notificationclick",{notification:{close(){},data:{url:n.url}}});assert.equal(opened,origin+n.inboxUrl);
 clients=[{url:origin+"/suites/menu-allergens",navigate:async url=>{navigated=url;return {url,focus:async()=>{focused=true;}};},focus:async()=>{},postMessage:value=>post=value}];
 await fire("notificationclick",{notification:{close(){},data:{url:n.inboxUrl}}});assert.equal(navigated,origin+n.inboxUrl);assert.equal(focused,true);
 clients[0].navigate=async()=>null;
 await fire("notificationclick",{notification:{close(){},data:{url:n.inboxUrl}}});assert.equal(post.type,"CHEF_PAGE_OPEN");assert.equal(post.url,n.inboxUrl);
 clients=[];await fire("notificationclick",{notification:{close(){},data:{url:"https://evil.example/"}}});assert.equal(opened,origin+CHEF_INBOX_PATH);
 console.log("PASS: retained history, new and legacy notification URLs, open/navigate/focus fallback, unsafe targets rejected.");
})().catch(e=>{console.error(e);process.exitCode=1;});
