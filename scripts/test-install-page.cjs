/* Render the installation component with controlled hooks to verify the device
   switch and preserve standalone / install-prompt behavior without a browser. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const jsxRuntime=require("react/jsx-runtime");
const code=ts.transpileModule(fs.readFileSync("app/install/page.tsx","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;

function harness({userAgent="iPhone",platform="iPhone",maxTouchPoints=5,standalone=false,mediaStandalone=false}={}){
 let index=0,states=[],effect,redirected="",listeners=new Map();
 const reactMock={useState(initial){const i=index++;if(!(i in states))states[i]=initial;return [states[i],next=>{states[i]=typeof next==="function"?next(states[i]):next;}];},useEffect(fn){effect=fn;}};
 const exports={};
 const localRequire=name=>{
   if(name==="react")return reactMock;
   if(name==="react/jsx-runtime")return jsxRuntime;
   if(name==="lucide-react")return new Proxy({},{get:(_t,key)=>String(key)});
   if(name.endsWith(".module.css"))return new Proxy({},{get:(_t,key)=>String(key)});
   return require(name);
 };
 const win={location:{replace(path){redirected=path;}},addEventListener(type,fn){listeners.set(type,fn);},removeEventListener(type){listeners.delete(type);}};
 new Function("require","exports","navigator","window","matchMedia",code)(localRequire,exports,{userAgent,platform,maxTouchPoints,standalone},win,()=>({matches:mediaStandalone}));
 function render(){index=0;return exports.default();}
 function mount(){render();return effect();}
 const flatten=node=>Array.isArray(node)?node.flatMap(flatten):node&&typeof node==="object"?[node,...flatten(node.props?.children)]:[];
 const get=(tree,fn)=>flatten(tree).find(fn);
 const buttons=tree=>flatten(tree).filter(node=>node.type==="button"&&node.props["aria-controls"]==="device-instructions");
 const guide=tree=>get(tree,node=>node.props?.id==="device-instructions");
 return {mount,render,guide,buttons,get,listeners,getRedirect:()=>redirected};
}

(async()=>{
 const ios=harness();const cleanup=ios.mount();let tree=ios.render();
 assert.equal(ios.guide(tree).props["aria-label"],"iPhone and iPad installation instructions");
 assert.deepEqual(ios.buttons(tree).map(b=>b.props["aria-pressed"]),[true,false]);
 assert.equal(ios.guide(tree).props.children.props.children.length,4);
 ios.buttons(tree)[1].props.onClick();tree=ios.render();
 assert.equal(ios.guide(tree).props["aria-label"],"Android installation instructions");
 assert.equal(ios.guide(tree).props.children.props.children.length,3);
 assert.deepEqual(ios.buttons(tree).map(b=>b.props["aria-pressed"]),[false,true]);
 ios.buttons(tree)[0].props.onClick();
 assert.equal(ios.guide(ios.render()).props["aria-label"],"iPhone and iPad installation instructions");
 assert.equal(ios.get(ios.render(),node=>node.type==="a").props.href,"/");
 cleanup();assert.equal(ios.listeners.size,0);
 const android=harness({userAgent:"Android Chrome",platform:"Linux armv8",maxTouchPoints:4});
 android.mount();assert.equal(android.guide(android.render()).props["aria-label"],"Android installation instructions");
 let prevented=false,prompted=false;
 android.listeners.get("beforeinstallprompt")({preventDefault(){prevented=true;},prompt:async()=>{prompted=true;},userChoice:Promise.resolve({outcome:"accepted"})});
 assert.equal(prevented,true);
 const install=android.get(android.render(),node=>node.type==="button"&&typeof node.props.disabled==="boolean");
 assert.ok(install);await install.props.onClick();assert.equal(prompted,true);
 assert.ok(android.get(android.render(),node=>node.props?.role==="status"));
 const tablet=harness({userAgent:"Macintosh Safari",platform:"MacIntel",maxTouchPoints:5});tablet.mount();assert.equal(tablet.guide(tablet.render()).props["aria-label"],"iPhone and iPad installation instructions");
 for(const options of [{standalone:true},{mediaStandalone:true}]){const app=harness(options);app.mount();assert.equal(app.getRedirect(),"/");assert.equal(app.listeners.size,0);}
 console.log("PASS: device defaults and switching, accessible selector state, iOS/Android instruction counts, native install prompt, iPad detection, existing Home Screen dashboard launch.");
})().catch(err=>{console.error(err);process.exitCode=1;});
