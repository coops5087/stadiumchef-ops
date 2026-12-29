const assert=require("node:assert/strict");
const fs=require("node:fs"),ts=require("typescript");
const path=require("node:path");
const dir=path.resolve("app/suites/menu-allergens");
const cache=new Map();
function load(file){
 if(cache.has(file)) return cache.get(file).exports;
 const mod={exports:{}};cache.set(file,mod);
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function("module","exports","require",code)(mod,mod.exports,(name)=>load(path.resolve(path.dirname(file),name+".ts")));
 return mod.exports;
}
const {majorAllergens,menuCategories,menuEntries,matchesMenu}=load(path.join(dir,"menu-data.ts"));
const {mlsMatrix,matrixAllergens,matrixCaution}=load(path.join(dir,"mls-matrix.ts"));
assert.deepEqual(menuCategories.filter(c=>c.menu==="MLS").map(c=>[c.id,c.entries.length]),[
 ["snacks",13],["salads",7],["entrees",13],["sweets",7],["event-day",14],["kickoff",7],["game-day",8],
 ["beverage-packages",5],["non-alcoholic",19],["beer",18],["wine",24],["spirits",31],["mls-wing-flavors",3],["mls-matrix-additions",2]
]);
assert.equal(new Set(menuEntries.map(e=>e.id)).size,menuEntries.length);
for(const entry of menuEntries){
 assert.ok(entry.name&&entry.description&&entry.review&&(entry.sheetOnly?entry.page===0:entry.menu==="MLS"?entry.page>=4&&entry.page<=16:entry.page>=1&&entry.page<=8));
 assert.ok(entry.indicated.every(a=>majorAllergens.includes(a)));
 assert.ok(entry.check.every(a=>majorAllergens.includes(a)&&!entry.indicated.includes(a)));
}
const get=(category,name)=>menuCategories.find(c=>c.id===category).entries.find(e=>e.name===name);
assert.deepEqual(get("snacks","Chilled Shrimp Cocktail").indicated,["Crustacean Shellfish"]);
assert.ok(get("salads","Chinese Chicken Salad").indicated.includes("Sesame"));
assert.ok(get("salads","The Authentic").indicated.includes("Wheat"));
assert.equal(get("snacks","Buffalo Chicken Dip").indicated.length,0);
assert.ok(get("event-day","Buffalo Chicken Dip").indicated.includes("Milk"));
assert.ok(get("sweets","Baker’s Cookie + Brownie Platter").markers.includes("Contains Nuts"));
assert.ok(get("event-day","Baker’s Cookie + Brownie Platter").note.includes("contains nuts"));
assert.ok(get("sweets","Cupcakes").note.includes("nut-free facility"));
for(const query of ["shrimp cocktail","CHICKEN TENDERS","creme brulee","hot dog","Chick-fil-A","Bakers cookie","WINE","sweet potato fries"]){assert.ok(menuEntries.some(e=>matchesMenu(e,query)),query);}
assert.equal(menuEntries.filter(e=>matchesMenu(e,"flibbertigibbet")).length,0);
assert.equal(mlsMatrix.length,42);
assert.deepEqual(new Set(menuEntries.filter(e=>e.menu==="MLS").flatMap(e=>e.matrix.map(r=>r.row))),new Set(mlsMatrix.map(r=>r.row)));
for(const r of mlsMatrix){assert.ok(r.yes.every(a=>matrixAllergens.includes(a)));assert.ok(r.conditional.every(a=>matrixAllergens.includes(a)&&!r.yes.includes(a)));}
assert.deepEqual(get("salads","Classic Caesar Salad").matrix[0].yes,["Milk","Egg","Fish","Wheat"]);
assert.deepEqual(get("snacks","Potato Chips + Gourmet Dips").matrix[0].conditional,["Wheat"]);
assert.deepEqual(get("sweets","Cupcakes").matrix[0].conditional,["Tree Nuts","Peanuts"]);
assert.equal(get("snacks","Bottomless Popcorn Bucket").matrix[0].yes.length,0);
assert.ok(matrixCaution("Chinese Chicken Salad","MLS").includes("Sesame blank"));
assert.ok(matrixCaution("Chicago-Style Cheesecake","MLS").includes("Wheat YES"));
assert.deepEqual(get("nfl-entrees","ATL Wings").matrix.map(r=>r.row),[28,29]);
assert.equal(get("nfl-entrees","ATL Wings - Dirty Bird").matrix.length,0);
assert.equal(get("nfl-entrees","Cold Seafood Platter").matrix.length,0);
assert.ok(get("nfl-entrees","Cold Seafood Platter").indicated.includes("Crustacean Shellfish"));
assert.ok(get("nfl-mvp","White Bean Dip").description.includes("tortilla chips"));
assert.ok(get("nfl-snacks","White Bean Dip").description.includes("naan bread"));
assert.equal(menuEntries.filter(e=>e.menu==="MLS"&&!e.sheetOnly&&!e.id.startsWith("mls-wing-flavors")).length,166);
assert.deepEqual(menuCategories.filter(c=>c.menu==="NFL").map(c=>c.entries.length),[19,8,23,9,7,8,10,17]);
for(const query of ["cold seafood platter","pesto pasta salad","dirty bird","nothing bundt cakes","mediterranean crudite","banana pudding trifle","popcorn remix","sushi","lobster mac"]){assert.ok(menuEntries.some(e=>matchesMenu(e,query)),query);}
const {allergenSummary}=load(path.join(dir,"allergen-summary.ts"));
const allSummaries=menuEntries.map(e=>[e,allergenSummary(e)]);
for(const [e,{listed,verify}] of allSummaries){
 assert.ok(listed.every(a=>e.indicated.includes(a)||e.menu==="MLS"&&e.matrix.some(r=>r.yes.includes(a))||a==="Nuts (Type Unspecified)"&&e.markers.includes("Contains Nuts")||["Mustard","Celery","Coconut"].includes(a)&&e.description.toLowerCase().includes(a.toLowerCase())));
 assert.ok(verify.every(a=>e.matrix.some(r=>r.yes.includes(a)||r.conditional.includes(a))));
 assert.ok(verify.every(a=>!listed.includes(a)));
}
assert.deepEqual(allergenSummary(get("salads","Classic Caesar Salad")).listed,["Milk","Egg","Fish","Wheat"]);
assert.deepEqual(allergenSummary(get("snacks","Potato Chips + Gourmet Dips")).verify,["Wheat"]);
assert.deepEqual(allergenSummary(get("sweets","Cupcakes")).verify,["Tree Nuts","Peanuts"]);
assert.ok(allergenSummary(get("salads","Chinese Chicken Salad")).listed.includes("Sesame"));
assert.ok(!allergenSummary(get("salads","Chinese Chicken Salad")).listed.includes("Peanuts"));
assert.ok(allergenSummary(get("nfl-salads","Classic Caesar Salad")).verify.includes("Fish"));
assert.ok(!allergenSummary(get("nfl-salads","Classic Caesar Salad")).listed.includes("Fish"));
assert.equal(allergenSummary(get("nfl-entrees","ATL Wings - Dirty Bird")).verify.length,0);
assert.ok(allergenSummary(get("nfl-entrees","ATL Wings")).note.includes("Dirty Bird Unverified"));
assert.ok(!allergenSummary(get("nfl-entrees","Cold Seafood Platter")).verify.includes("Fish"));
console.log("PASS: "+menuEntries.length+" listings; category counts, unique IDs, ingredient evidence, source pages, uncertainty, variant differences and normalized searches.");
