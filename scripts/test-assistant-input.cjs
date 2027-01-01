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
function harness({nativeVoice=true,failStart=false}={}){
 let index=0,states=[],effects=[],lastRecognizer=null,focusCalls=0,blurCalls=0;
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
 const win={speechSynthesis:{cancel(){}},...(nativeVoice?{SpeechRecognition:Recognizer}:{})};
 const exports={};
 const localRequire=name=>{
  if(name==="react")return reactMock;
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
 return {render,find,box:()=>find(render(),n=>n.type==="textarea").props,mic:()=>find(render(),n=>n.type==="button"&&n.props["aria-pressed"]!==undefined).props,recognizer:()=>lastRecognizer,focus:()=>focusCalls,blur:()=>blurCalls,dispose:()=>clean.forEach(fn=>fn())};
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
