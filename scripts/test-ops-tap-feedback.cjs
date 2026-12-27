const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const code = ts.transpileModule(fs.readFileSync("app/ops-tap-feedback.tsx","utf8"), {
 compilerOptions: {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}
}).outputText;
const mod = {exports:{}};
new Function("require","module","exports",code)(require,mod,mod.exports);
let now=0, nextTimer=0;
const timers=new Map(), listeners=new Map(), windowListeners=new Map();
function advance(ms) {
 const until=now+ms;
 while(true){
  const next=[...timers.entries()].sort((a,b)=>a[1].time-b[1].time)[0];
  if(!next||next[1].time>until)break;
  now=next[1].time;timers.delete(next[0]);next[1].fn();
 }
 now=until;
}
const win={
 setTimeout(fn,ms){const id=++nextTimer;timers.set(id,{time:now+ms,fn});return id},
 clearTimeout(id){timers.delete(id)},
 addEventListener(name,fn){windowListeners.set(name,fn)},
 removeEventListener(name){windowListeners.delete(name)}
};
const doc={
 defaultView:win,addEventListener(name,fn,capture){assert.equal(capture,true);listeners.set(name,fn)},
 removeEventListener(name,fn,capture){assert.equal(capture,true);listeners.delete(name)}
};
class Element{
 constructor(kind,card=null){this.kind=kind;this.card=card;this.attributes=new Map();this.isConnected=true;this.activations=0}
 closest(selector){if(selector.includes(".tool-card"))return this.card;return this.kind==="picker"?null:this}
 matches(selector){return selector==="summary"?this.kind==="summary":this.disabled===true}
 setAttribute(key,value){this.attributes.set(key,value)}
 removeAttribute(key){this.attributes.delete(key)}
 hasAttribute(key){return this.attributes.has(key)}
 getAttribute(key){return this.attributes.get(key)}
 click(){dispatch(this,{isTrusted:false})}
}
class HTMLAnchorElement extends Element{
 constructor(card=null){super("link",card);this.protocol="https:";this.setAttribute("href","/test")}
}
global.Element=Element;global.HTMLAnchorElement=HTMLAnchorElement;
function dispatch(target,extra={}){
 const e={target,isTrusted:true,button:0,cancelable:true,defaultPrevented:false,preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.stopped=true},...extra};
 listeners.get("click")?.(e);
 if(!e.defaultPrevented&&!e.stopped)target.activations++;
 return e;
}
const highlighted=e=>e.hasAttribute("data-ops-tap-highlight");
const dispose=mod.exports.installOpsTapFeedback(doc);
const card=new Element("card"),open=new Element("button",card);
assert.equal(dispatch(open).defaultPrevented,true);
assert.equal(highlighted(card),true);assert.equal(open.activations,0);
advance(279);assert.equal(open.activations,0);advance(1);assert.equal(open.activations,1);
advance(200);assert.equal(highlighted(card),false);
const folder=new Element("summary");dispatch(folder);assert.equal(folder.activations,1);assert.ok(highlighted(folder));advance(480);assert.ok(!highlighted(folder));
const link=new HTMLAnchorElement();link.setAttribute("target","_blank");link.setAttribute("rel","noopener noreferrer");
dispatch(link);assert.ok(highlighted(link));assert.equal(link.activations,0);advance(280);assert.equal(link.activations,1);assert.equal(link.getAttribute("target"),"_blank");assert.equal(link.getAttribute("rel"),"noopener noreferrer");
const picker=new Element("picker");dispatch(picker);assert.equal(picker.activations,1);assert.equal(highlighted(picker),false);
const download=new HTMLAnchorElement();download.setAttribute("download","document.pdf");dispatch(download);assert.equal(download.activations,1);assert.equal(highlighted(download),false);
const modified=new HTMLAnchorElement();dispatch(modified,{metaKey:true});assert.equal(modified.activations,1);assert.equal(highlighted(modified),false);
const first=new HTMLAnchorElement(),second=new HTMLAnchorElement();dispatch(first);advance(100);dispatch(second);advance(280);assert.equal(first.activations,0);assert.equal(second.activations,1);assert.equal(highlighted(first),false);
const pending=new HTMLAnchorElement();dispatch(pending);windowListeners.get("pagehide")();advance(500);assert.equal(pending.activations,0);assert.equal(highlighted(pending),false);
dispose();assert.equal(listeners.size,0);assert.equal(windowListeners.size,0);assert.equal(timers.size,0);
console.log("PASS: card highlight persists 280ms before launch, native folder toggles, link target preservation, file pickers/downloads/modifiers unchanged, cancellation and cleanup.");
