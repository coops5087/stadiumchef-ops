/* Exercise the assistant's real composer handlers without a browser, microphone,
   production records, or paid requests. */
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const jsxRuntime=require("react/jsx-runtime");
function compile(file){
 return ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
}
const normalizer={};new Function("exports",compile("app/assistant/speech-normalization.ts"))(normalizer);
const code=compile("app/assistant/workspace.tsx");
const flatten=node=>Array.isArray(node)?node.flatMap(flatten):node&&typeof node==="object"?[node,...flatten(node.props?.children)]:[];
function harness({nativeVoice=true,failStart=false,history=[]}={}){
 let index=0,states=[],effects=[],lastRecognizer=null,focusCalls=0,blurCalls=0,printCalls=0,afterPrint=null;
 if(history.length)states[5]=history;
 const reactMock={
  useState(initial){const i=index++;if(!(i in states))states[i]=initial;return [states[i],next=>{states[i]=typeof next==="function"?next(states[i]):next}];},
  useRef(initial){const i=index++;if(!(i in states))states[i]={current:initial};return states[i];},
  useCallback(fn){return fn;},
  useEffect(fn){effects.push(fn);}
 };
 class Recognizer {
  constructor(){lastRecognizer=this;}
  start(){if(failStart)throw Error("Speech unavailable");this.started=true;}
  stop(){this.stopped=true;}
  abort(){this.aborted=true;}
 }
 const textarea={focus(){focusCalls++;},blur(){blurCalls++;},scrollIntoView(){}};
 const win={speechSynthesis:{cancel(){}},print(){printCalls++;},addEventListener(name,callback){if(name==="afterprint")afterPrint=callback;},...(nativeVoice?{SpeechRecognition:Recognizer}:{})};
 const exports={};
 const localRequire=name=>{
  if(name==="react")return reactMock;
  if(name==="react-dom")return {flushSync(fn){fn();}};
  if(name==="./recipe-print-sheet")return ()=>null;
  if(name==="./recipe-order-guide-panel")return {RecipeOrderGuidePanel:()=>null,RecipeOrderGuidePrintSheet:()=>null};
  if(name==="react/jsx-runtime")return jsxRuntime;
  if(name==="lucide-react"||name.endsWith(".module.css"))return new Proxy({},{get:(_t,key)=>key==="__esModule"?false:String(key)});
  if(name==="./model")return {examples:Array(7).fill("Who is working in stand 133?")};
  if(name==="./speech-normalization")return normalizer;
  if(name==="./warehouse-command")return {parseWarehouseCommand:()=>null};
  if(name==="./build-command")return {parseBuildCommand:()=>null};
  if(name==="./warehouse-review"||name==="./build-review")return ()=>null;
  if(name==="../backup-product-types")return {BACKUP_FULFILLMENT_PATH:"/warehouse"};
  if(name==="../analytics-client")return {recordOpsTask(){}};
  throw Error("Unexpected module "+name);
 };
 new Function("require","exports","window",code)(localRequire,exports,win);
 const find=(tree,predicate)=>flatten(tree).find(predicate);
 function render(){index=0;effects=[];const tree=exports.default({authenticated:true});const box=find(tree,n=>n.type==="textarea");box.props.ref.current=textarea;return tree;}
 render();const clean=effects.map(fn=>fn()).filter(fn=>typeof fn==="function");render();
 return {render,find,box:()=>find(render(),n=>n.type==="textarea").props,mic:()=>find(render(),n=>n.type==="button"&&n.props["aria-pressed"]!==undefined).props,recognizer:()=>lastRecognizer,focus:()=>focusCalls,blur:()=>blurCalls,prints:()=>printCalls,finishPrint:()=>afterPrint?.(),dispose:()=>clean.forEach(fn=>fn())};
}
const mobile=harness();
assert.equal(mobile.focus(),0,"No keyboard when assistant opens");
assert.ok(!mobile.box().readOnly&&!mobile.box().disabled);
mobile.mic().onClick();
const first=mobile.recognizer();assert.ok(first.started);assert.equal(mobile.focus(),0);
first.onresult({results:[[{transcript:"Who is working in stand 135?"}]]});
assert.equal(mobile.box().value,"Who is working in stand 135?");
assert.ok(!mobile.box().readOnly,"A tap must be able to edit even before recognition finishes");
const lateResult=first.onresult;
mobile.box().onFocus();
assert.ok(first.aborted);assert.equal(mobile.mic()["aria-pressed"],false);
mobile.box().onChange({target:{value:"Who is working in stand 133?"}});
lateResult({results:[[{transcript:"Who is working in stand 135?"}]]});
assert.equal(mobile.box().value,"Who is working in stand 133?","Late speech must not overwrite typed correction");
mobile.mic().onClick();
const second=mobile.recognizer();second.onresult({results:[[{transcript:"Mark 30 shrimp cocktails ready for sweets"}]]});second.onend();
assert.equal(mobile.box().value,"Mark 30 shrimp cocktails ready for Suites");assert.equal(mobile.focus(),0);
mobile.box().onFocus();mobile.box().onChange({target:{value:"Mark 35 shrimp cocktails ready for Suites"}});
assert.equal(mobile.box().value,"Mark 35 shrimp cocktails ready for Suites");
const suggestion=mobile.find(mobile.render(),n=>n.type==="button"&&String(n.props.className).includes("warehouseSuggestion"));
suggestion.props.onClick();assert.equal(mobile.box().value,"Send five cases of chicken wings to 115 West Nest");assert.equal(mobile.focus(),0);
mobile.dispose();
for(const options of [{nativeVoice:false},{failStart:true}]){
 const h=harness(options);h.mic().onClick();
 assert.equal(h.focus(),0,"Fallback cannot automatically open keyboard");
 assert.ok(h.find(h.render(),n=>n.props?.role==="status"&&String(n.props.children).includes("question box")));
 h.box().onFocus();h.box().onChange({target:{value:"Who is working in stand 133?"}});
 assert.equal(h.box().value,"Who is working in stand 133?");h.dispose();
}
console.log("PASS: editable speech transcript, no programmatic keyboard focus, tapping the question box stops recognition, late results ignored, voice fallback and suggestions do not open keyboard.");

// Print only a successful, scaled recipe. The record is synthetic and never
// includes any actual protected recipe ingredients or production information.
const scaledRecipe={name:"Synthetic dressing",yieldLabel:"10 gallons",ingredients:[["Synthetic ingredient A","2 cups"],["Synthetic ingredient B","4 lb"]],preparation:["Synthetic preparation step.","Source shelf life: synthetic record."],notes:"Synthetic note.",source:"Commanders Testing · Recipe Library",scalingNote:"Exact saved reference result. Commanders testing only."};
const recipeAnswer={title:"Commanders Testing · Synthetic dressing",status:"found",message:"10 gallons",sources:[],scaledRecipe,orderGuideKey:"a".repeat(64)};
const printHarness=harness({history:[{id:2,question:"Scale synthetic dressing",answer:recipeAnswer},{id:1,question:"Staffing",answer:{title:"Synthetic staff",status:"found",message:"Not for print",sources:[]}}]});
let tree=printHarness.render();
const printButton=printHarness.find(tree,n=>n.type==="button"&&n.props.className==="printButton");
assert.ok(printButton);assert.equal(tree.props["data-recipe-printing"],undefined);
printButton.props.onClick();assert.equal(printHarness.prints(),1);
tree=printHarness.render();assert.equal(tree.props["data-recipe-printing"],"true");
const sheet=printHarness.find(tree,n=>n.props?.recipe===scaledRecipe);assert.ok(sheet);
printHarness.finishPrint();assert.equal(printHarness.render().props["data-recipe-printing"],undefined);printHarness.dispose();
const staffHarness=harness({history:[{id:1,question:"Staffing",answer:{title:"Synthetic staff",status:"found",message:"Not for print",sources:[]}}]});
assert.equal(staffHarness.find(staffHarness.render(),n=>n.type==="button"&&n.props.className==="printButton"),undefined);staffHarness.dispose();
const printExports={};
new Function("require","exports",compile("app/assistant/recipe-print-sheet.tsx"))(name=>name.endsWith(".module.css")?new Proxy({},{get:(_t,key)=>key==="__esModule"?false:String(key)}):require(name),printExports);
const html=require("react-dom/server").renderToStaticMarkup(require("react").createElement(printExports.default,{recipe:scaledRecipe}));
for(const expected of ["Synthetic dressing","10 gallons","Synthetic ingredient A","2 cups","Synthetic ingredient B","4 lb","Preparation","Synthetic preparation step.","Storage &amp; Handling","Synthetic note.","Commanders testing only."])assert.ok(html.includes(expected),expected);
assert.ok(!html.includes("Synthetic staff"));
const styles=fs.readFileSync("app/assistant/assistant.module.css","utf8");
assert.match(styles,/\.shell\[data-recipe-printing="true"\] > :not\(\.printSheet\) \{display:none!important\}/);
assert.match(styles,/@page recipeSheet \{size:letter/);
console.log("PASS: selected scaled recipe print handler, print-only sheet, original quantities and prep notes, print cleanup, non-recipe exclusion.");

(async()=>{
 const syntheticGuide={name:"Synthetic dressing",yieldLabel:"10 gallons",source:scaledRecipe.source,scalingNote:scaledRecipe.scalingNote,catalogLoaded:true,rows:[{name:"Synthetic ingredient A",needed:"2 cups",buy:"1 case",pack:"Synthetic pack",category:"Synthetic category",status:"ready",basis:"Suites Order Guide"},{name:"Synthetic ingredient B",needed:"4 lb",buy:"4 lbs",pack:"Recipe quantity",category:"Recipe Quantities",status:"estimated",basis:"Demo estimate"}]};
 const storedFetch=global.fetch;let calls=0;
 global.fetch=async(url,opts)=>{calls++;const payload=JSON.parse(opts.body);assert.equal(payload.action,"recipe-order-guide");assert.equal(payload.key,recipeAnswer.orderGuideKey);return {ok:true,json:async()=>({orderGuide:syntheticGuide})};};
 try{
  const h=harness({history:[{id:2,question:"Scale synthetic dressing",answer:recipeAnswer}]});
  const button=()=>h.find(h.render(),n=>n.type==="button"&&n.props.className==="orderGuideButton");
  assert.ok(button());assert.equal(button().props["aria-expanded"],false);button().props.onClick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,1);assert.equal(button().props["aria-expanded"],true);
  const panel=h.find(h.render(),n=>n.props?.guide===syntheticGuide&&typeof n.props.onPrint==="function");assert.ok(panel);
  panel.props.onPrint();assert.equal(h.prints(),1);assert.ok(h.find(h.render(),n=>n.props?.guide===syntheticGuide&&n.props.onPrint===undefined));
  h.finishPrint();assert.equal(h.render().props["data-recipe-printing"],undefined);
  button().props.onClick();assert.equal(button().props["aria-expanded"],false);
  button().props.onClick();assert.equal(calls,1,"Reopening a guide does not make another network request");
  h.dispose();
  const exports={};
  new Function("require","exports",compile("app/assistant/recipe-order-guide-panel.tsx"))(name=>name.endsWith(".module.css")?new Proxy({},{get:(_t,key)=>key==="__esModule"?false:String(key)}):require(name),exports);
  const html=require("react-dom/server").renderToStaticMarkup(require("react").createElement(exports.RecipeOrderGuidePrintSheet,{guide:syntheticGuide}));
  for(const value of ["Synthetic dressing","10 gallons","2 cups","1 case","4 lb","4 lbs","Recipe quantity","Demo estimate","No order has been submitted"])assert.ok(html.includes(value),value);
  assert.ok(!/Require review|Items To Review|>Review<|Pack size not verified/i.test(html));
  const panelHtml=require("react-dom/server").renderToStaticMarkup(require("react").createElement(exports.RecipeOrderGuidePanel,{guide:syntheticGuide,onPrint:()=>{},disabled:false}));
  assert.ok(panelHtml.includes("Demo Order Guide")&&panelHtml.includes("4 lbs"));assert.ok(!/Require review|Items To Review|>Review<|Pack size not verified/i.test(panelHtml));
  console.log("PASS: Order Guide button loads only on tap, uses matching batch key, opens inline, prints selected guide, reopens without repeat cost.");
 }finally{global.fetch=storedFetch;}
})().catch(e=>{console.error(e);process.exitCode=1;});
