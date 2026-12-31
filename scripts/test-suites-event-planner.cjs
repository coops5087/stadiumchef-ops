const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),crypto=require("node:crypto");
function load(f){const code=ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const mod={exports:{}};new Function("require","module","exports",code)(n=>n==="server-only"?{}:n.startsWith(".")?load(path.resolve(path.dirname(f),n+".ts")):require(n),mod,mod.exports);return mod.exports}
const {parsePages}=load("app/suites/event-planner/parse-report.ts"),{makeCatalog,suggestion,aggregate,buildTransfer}=load("app/suites/event-planner/mapping.ts"),{rowChanges,readTransfer,SWEEP_STORAGE}=load("app/suites/event-planner/transfer.ts");
const head=(i,n)=>"Kitchen Summary Report Date:\nTime:\nPage:\n12/31/2026\n15:21\n"+i+" of "+n+"\n";
const combined="Kitchen Summary Combined\n1/10/2027 1:00:00 PM thru 1/10/2027 1:00:00 PM\nHot Food\n";
const header="Item Number Item Description Qty.\n";
const pages=[{num:1,text:head(1,3)+"Level: All\nPantry: All\nSuite: All\nKitchen Notes Combined\nSensitive customer text 1234"},{num:2,text:head(2,3)+combined+header+"123 Menu Item A 12\n124 Menu Item B 4"},{num:3,text:head(3,3)+header+"222 Recipe Component 9"}];
const report=parsePages(pages);
assert.equal(report.rows.length,3);assert.equal(report.date,"2027-01-10");assert(report.fullScope&&report.hasNotes);assert(!JSON.stringify(report).includes("Sensitive customer"));
assert.throws(()=>parsePages(pages.slice(0,2)),/page numbering/);assert.throws(()=>parsePages([...pages.slice(0,2),{num:3,text:head(3,3)+header+"123 Menu Item A 8"}]),/appears more than once/);
assert.throws(()=>parsePages([...pages.slice(0,2),{num:3,text:head(3,3)+header+"unreadable row"}]),/Could not read/);
const prep={items:[{id:1,name:"Recipe A"},{id:2,name:"Other Menu"}],unmapped:[]},order={items:[{id:"r-a",name:"Recipe A",ingredients:[{amount:1}]},{id:"r-b",name:"Other Menu",ingredients:[{amount:1}]}]};
const catalog=makeCatalog(prep,order),mapping={"123":{name:"Menu Item A",target:"1",kind:"matched",note:""},"124":{name:"Menu Item B",target:"1",kind:"review",note:"Verify size"},"222":{name:"Recipe Component",target:"covered",kind:"component",note:"Counted in recipe"}};
const choices=Object.fromEntries(report.rows.map(r=>{const p=suggestion(r,mapping,catalog);return [r.id,{target:p.target,qty:r.qty,review:p.kind==="review"}]}));
const a=aggregate(report,choices,catalog);assert.deepEqual(a.prepOrders,{"1":16});assert.deepEqual(a.orderOrders,{"r-a":16});assert.equal(a.componentCount,1);assert.equal(suggestion({...report.rows[0],name:"Changed"},mapping,catalog).kind,"manual");
assert.equal(rowChanges(report,{...report,rows:[{...report.rows[0],qty:14},report.rows[1]]}).length,2);
const transfer=buildTransfer(report,choices,catalog,"Event",5,"transfer1",new Date().toISOString());assert.equal(transfer.buffer,5);assert.equal(transfer.date,"2027-01-10");const store=new Map([[SWEEP_STORAGE,JSON.stringify({latest:transfer,history:[]})]]);global.localStorage={getItem:k=>store.get(k)};assert.deepEqual(readTransfer(),transfer);
const auth=load("app/suites-event-planner-auth.ts");process.env.MAINTENANCE_MANAGER_AUTH=JSON.stringify({signingKey:crypto.randomBytes(32).toString("base64url")});const now=Date.now(),cookie=auth.createPlannerSession(now);assert(auth.validPlannerSession(cookie,now));assert(!auth.validPlannerSession(cookie+"x",now));assert(!auth.validPlannerSession(cookie,now+13*3600000));

console.log("Event planner parser, mapping, comparison, transfer and session tests passed.");
