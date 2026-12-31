const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),crypto=require("node:crypto");
function load(file) {
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function("require","module","exports",code)(name=>name==="server-only"?{}:require(name),mod,mod.exports);
 return mod.exports;
}
const {calculate,normalizePlan,csvText,rowSignature,validQty,validBuffer}=load("app/suites/prep-calculator/model.ts");
const fixture={version:1,items:[{id:1,name:"Menu A"},{id:2,name:"Menu B"},{id:3,name:"Menu C"}],unmapped:[3],rows:[
 {id:"1",name:"Shared",tab:"cold",lines:[{kind:"int",unit:"case",parts:[[1,0.5],[2,0.5]]}]},
 {id:"2",name:"Cooked",tab:"hot",lines:[{kind:"weight",parts:[[1,1.25]]}]},
 {id:"3",name:"Dressing",tab:"condiments",lines:[{kind:"volume",parts:[[2,0.25]]}]},
 {id:"4",name:"Dessert",tab:"dessert",lines:[{kind:"paired",unit:"each",parts:[[1,2]],pack:{size:4,unit:"case"}}]}
]};
assert.equal(calculate(fixture,{},0).length,0);
assert.equal(calculate(fixture,{},0,true).length,4);
assert.deepEqual(calculate(fixture,{1:1,2:1},0).map(r=>r.quantity),[["1 case"],["1.3 lb"],["1 qt"],["2 each — pull 1 case"]]);
assert.deepEqual(calculate(fixture,{1:1,2:1},5).map(r=>r.quantity),[["2 cases"],["1.4 lb"],["1.1 qt"],["3 each — pull 1 case"]]);
assert.deepEqual(calculate(fixture,{1:2},0).map(r=>r.quantity),[["1 case"],["2.5 lb"],["4 each — pull 1 case"]]);
assert.deepEqual(calculate(fixture,{1:1,2:1},0)[0].sources,["Menu A","Menu B"]);
assert.equal(validQty(-1),0);assert.equal(validQty(Infinity),0);assert.equal(validQty(10000),9999);assert.equal(validBuffer(7),0);
assert.deepEqual(normalizePlan({orders:{"1":"2","-1":2,"67":1},buffer:5}).orders,{"1":2});
assert(csvText([["=1"]]).includes("'=1"));
const a=calculate(fixture,{1:1},0)[0],b=calculate(fixture,{1:1,2:1},0)[0];
assert.notEqual(rowSignature(normalizePlan({}),a),rowSignature(normalizePlan({}),b));
const auth=load("app/prep-calculator-auth.ts");
process.env.MAINTENANCE_MANAGER_AUTH=JSON.stringify({signingKey:crypto.randomBytes(32).toString("base64url")});
const now=Date.now(),cookie=auth.createPrepSession(now);
assert.equal(auth.validPrepSession(cookie,now),true);
assert.equal(auth.validPrepSession(cookie+"x",now),false);
assert.equal(auth.validPrepSession(cookie,now+13*60*60*1000),false);
if(process.env.SUITES_PREP_REFERENCE_V1){
 const data=load("app/prep-calculator-store.ts").readPrepData();
 assert(data);assert.equal(data.items.length,66);assert.equal(data.rows.length,137);
 assert.equal(new Set(data.rows.map(r=>r.id)).size,137);assert.equal(data.unmapped.length,5);
 const all=Object.fromEntries(data.items.map(i=>[i.id,1]));
 const rows=calculate(data,all,0),buffered=calculate(data,all,5);
 assert.equal(rows.length,137);assert.equal(buffered.length,137);
 assert.equal(calculate(data,{},0,true).length,137);
 for(const r of [...rows,...buffered]) {assert(r.quantity.length>0);assert(r.quantity.every(q=>!q.includes("NaN")&&!q.includes("Infinity")));assert(r.sources.length>0);}
 assert.deepEqual(["cold","hot","condiments","dessert"].map(k=>rows.filter(r=>r.tab===k).length),[43,32,39,23]);
 process.env.SUITES_PREP_REFERENCE_V1="invalid";
 assert.equal(load("app/prep-calculator-store.ts").readPrepData(),null);
 console.log("Protected reference verified: 66 menu items, 137 prep tasks, 4 sheets.");
}
console.log("Prep calculator aggregation, rounding, buffer, export, and session tests passed.");
