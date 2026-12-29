const assert=require("node:assert/strict");
const fs=require("node:fs"),ts=require("typescript");
const code=ts.transpileModule(fs.readFileSync("app/suites/menu-allergens/menu-data.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};new Function("module","exports",code)(mod,mod.exports);
const {majorAllergens,menuCategories,menuEntries,matchesMenu}=mod.exports;
assert.deepEqual(menuCategories.map(c=>[c.id,c.entries.length]),[
 ["snacks",13],["salads",7],["entrees",13],["sweets",7],["event-day",14],["kickoff",7],["game-day",8],
 ["beverage-packages",5],["non-alcoholic",19],["beer",18],["wine",24],["spirits",31]
]);
assert.equal(new Set(menuEntries.map(e=>e.id)).size,menuEntries.length);
for(const entry of menuEntries){
 assert.ok(entry.name&&entry.description&&entry.review&&entry.page>=4&&entry.page<=16);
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
console.log("PASS: "+menuEntries.length+" listings; category counts, unique IDs, ingredient evidence, source pages, uncertainty, variant differences and normalized searches.");
