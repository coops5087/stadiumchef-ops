import "server-only";
import type { NextRequest } from "next/server";
import { toolUnlocked, type ToolScope } from "./auth";

const labels={prices:"Update vendor prices",copy:"Copy recipes to another device"} as const;
const stubs={
  prices:'<div hidden style="display:none!important" aria-hidden="true"><input type="hidden" id="pfile" disabled><button type="button" id="reset" disabled></button><p id="pmsg" hidden></p></div>',
  copy:'<div hidden style="display:none!important" aria-hidden="true"><button type="button" id="bk" disabled></button><input type="hidden" id="bf" disabled><p id="bmsg" hidden></p></div>',
};
const errorText:Record<string,string>={
  invalid:"Incorrect PIN. Please try again.",
  limit:"Too many attempts. Please try again in 10 minutes.",
  unavailable:"Unlocking is temporarily unavailable. Please try again.",
  origin:"Please open Cost a Menu Item directly in Stadium Ops and try again.",
};
function gate(req:NextRequest,scope:ToolScope,original:string){
  const label=labels[scope], selected=req.nextUrl.searchParams.get("unlock")===scope;
  const error=selected?errorText[req.nextUrl.searchParams.get("error")||""]:"";
  const open=selected?" open":"";
  const id=' id="costing-protected-'+scope+'"';
  const focus=selected?'<script>window.addEventListener("load",function(){requestAnimationFrame(function(){document.getElementById("costing-protected-'+scope+'")?.scrollIntoView({block:"center"})})},{once:true})</script>':"";
  if(toolUnlocked(req,scope)) {
    const lock='<form method="post" action="/cost-a-menu/api/lock-tool" style="margin-top:12px"><input type="hidden" name="scope" value="'+scope+'"><button type="submit">Lock '+(scope==="prices"?"price updates":"recipe transfer")+'</button></form>';
    return original.replace(/^<details([^>]*)>/,(_m,attrs)=>'<details'+attrs+id+open+'>').replace(/<\/details>$/,lock+'</details>'+focus);
  }
  return '<details'+id+(scope==="copy"?' style="margin-top:0"':'')+open+'><summary>'+label+' <span aria-hidden="true" style="font-size:.9em">🔒</span></summary><p>Enter the Stadium Ops PIN to unlock this section.</p>'+
    (error?'<p role="alert" style="color:#ff9199;font-weight:700">'+error+'</p>':'')+
    '<form method="post" action="/cost-a-menu/api/unlock" style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:12px 0"><input type="hidden" name="scope" value="'+scope+'"><label style="display:flex;flex-direction:column;gap:5px">PIN<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" required autocomplete="off" style="width:130px;max-width:100%"></label><button type="submit" class="btn">Unlock</button></form>'+stubs[scope]+'</details>'+focus;
}
// The Blob file itself is never changed. Replace only the two exact UI sections
// in the outgoing HTML, keeping hidden ID-only placeholders for its unchanged scripts.
export function protectToolSections(html:string,req:NextRequest){
  let output=html;
  for(const scope of ["prices","copy"] as const){
    const label=labels[scope];
    const pattern=new RegExp("<details(?: [^>]*)?><summary>"+label+"</summary>[\\s\\S]*?</details>","g");
    const matches=output.match(pattern);
    if(!matches||matches.length!==1)throw new Error("Protected control markup does not match");
    output=output.replace(pattern,match=>gate(req,scope,match));
  }
  return output;
}
