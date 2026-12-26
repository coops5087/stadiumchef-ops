import { NextRequest, NextResponse } from "next/server";
import { configured, role, mode, publicCostingEnabled, login, makeSession, COOKIE, AGE, requestOrigin, loginKey, toolPinConfigured, verifyToolPin, toolCookie, makeToolSession, TOOL_AGE, type ToolScope } from "../_server/auth";
import { OWNER_COOKIE } from "../../one-sheet-auth";
import { limitLogin } from "../_server/store";
import { privateHeaders, json } from "../_server/shared-http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{part?:string[]}>};
const headers={...privateHeaders,"Referrer-Policy":"same-origin","X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"};
function html(data:string,status=200){return new NextResponse(data,{status,headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});}
function redirect(path:string){return new NextResponse(null,{status:303,headers:{...headers,Location:path}});}
function view(req:NextRequest){const v=req.nextUrl.searchParams.get("view");return v==="cook"||v==="cost"?v:"";}
function target(v:string){return "/cost-a-menu"+(v?"?view="+v:"");}
function loginUrl(v:string,error=""){return "/cost-a-menu/login?"+new URLSearchParams({...v?{view:v}:{},...error?{error}:{}}).toString();}
function toolTarget(scope:ToolScope,error=""){return "/cost-a-menu.html?"+new URLSearchParams({unlock:scope,...error?{error}:{}}).toString()+"#cost";}
function loginPage(req:NextRequest,status=200){
const v=view(req),error=req.nextUrl.searchParams.get("error");
return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign In | Cost a Menu Item</title><style>
:root{color-scheme:dark;background:#0d0e10;color:#f5f5f5;font:16px Arial,sans-serif}*{box-sizing:border-box}body{margin:0}main{max-width:520px;margin:0 auto;padding:30px 18px}.brand{text-align:center;font-size:24px;font-weight:900;letter-spacing:.05em;margin-bottom:24px}.brand b{color:#e2343d}a{color:white;font-weight:700;text-decoration:none}.panel{margin-top:18px;border:1px solid #61313a;border-top:4px solid #c03b48;border-radius:9px;background:#1a1a1e;padding:24px}h1{margin:0 0 12px;font-size:30px}p{line-height:1.5;color:#cacace}label{display:block;font-weight:700;margin:20px 0 8px}input{width:100%;background:#101114;color:white;border:1px solid #626266;padding:13px;border-radius:5px;font:inherit}button{width:100%;margin-top:20px;padding:14px;border:1px solid #de6974;border-radius:5px;background:#a6222b;color:white;font:700 16px Arial,sans-serif;cursor:pointer}.error{background:#352024;color:#ffc8cc;padding:12px;border-radius:5px}
</style></head><body><main><div class="brand">STADIUM <b>OPS</b></div><a href="/">← BACK TO DASHBOARD</a><section class="panel"><h1>Cost a Menu Item</h1><p>Recipes and menu costing are open without a password. The two protected tools can be unlocked using the Stadium Ops PIN inside Cost a Menu Item. SC/owner sign-in remains available here.</p>${error?'<p class="error" role="alert">'+(error==="limit"?"Too many attempts. Try again in 10 minutes.":error==="unavailable"?"Sign-in is temporarily unavailable.":error==="origin"?"Please open Cost a Menu Item in a new browser tab and try again.":error==="owner"?"The SC/owner password is required to update shared vendor prices.":"Incorrect password.")+'</p>':""}<form method="post" action="/cost-a-menu/api/login"><input type="hidden" name="view" value="${v}"><label for="password">Password</label><input id="password" name="password" type="password" required maxlength="128" autocomplete="current-password"><button type="submit">Sign in</button></form></section></main></body></html>`,status);
}
export async function GET(req:NextRequest,ctx:Ctx){
 const action=((await ctx.params).part||[]).join("/"),v=view(req);
 if(!configured())return html('<!doctype html><title>Cost a Menu Item</title><p>Cost a Menu Item is unavailable for this environment.</p>',503);
 const current=role(req);
 if(action==="login")return current==="admin"||(!publicCostingEnabled()&&current)?redirect(target(v)):loginPage(req);
 if(action==="admin")return current==="admin"?redirect("/cost-a-menu?view=cost"):redirect(loginUrl("cost"));
 if(action===""){
   if(!publicCostingEnabled()&&!current)return redirect(loginUrl(v));
   return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cost a Menu Item | Stadium Ops</title><style>html,body{height:100%;margin:0}body{display:flex;flex-direction:column;background:#121316;color:#f4f4f4;font:14px Arial,sans-serif}nav{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-bottom:1px solid #414246;box-sizing:border-box;flex-wrap:wrap}nav a,nav button{color:#f4f4f4;font:700 13px Arial,sans-serif;text-decoration:none;background:none;border:0;padding:6px 2px;cursor:pointer}nav a:hover,nav button:hover{text-decoration:underline}nav form{margin:0;display:flex;align-items:center;gap:12px}nav span{color:#9bd3a7;font-size:12px}iframe{display:block;flex:1;min-height:0;width:100%;border:0}</style></head><body><nav aria-label="Cost a Menu Item navigation"><a href="/">← BACK TO DASHBOARD</a>${current==="admin"?'<form method="post" action="/cost-a-menu/api/logout"><span>SC/owner signed in</span><button type="submit">Sign out</button></form>':''}</nav><iframe src="/cost-a-menu.html${v?"#"+v:""}" title="Cost a Menu Item"></iframe></body></html>`);
 }
 return json({error:"Not found."},404);
}
function cookieSettings(maxAge:number,path="/"){return {httpOnly:true,secure:true,sameSite:"strict" as const,path,maxAge};}
export async function POST(req:NextRequest,ctx:Ctx){
 const action=((await ctx.params).part||[]).join("/");
 if(!configured())return json({error:"Cost a Menu Item unavailable."},503);
 if(!requestOrigin(req))return action==="api/login"?redirect(loginUrl("","origin")):action==="api/unlock"?redirect(toolTarget("prices","origin")):json({error:"Open Cost a Menu Item directly in Stadium Ops."},403);
 if(action==="api/unlock"||action==="api/lock-tool"){
   if(Number(req.headers.get("content-length")||0)>4096||!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return json({error:"Invalid unlock request."},400);
   const raw=await req.text();if(raw.length>4096)return json({error:"Invalid unlock request."},400);
   const data=new URLSearchParams(raw),scope=data.get("scope");
   if(scope!=="prices"&&scope!=="copy")return json({error:"Unknown protected section."},400);
   if(action==="api/lock-tool"){const res=redirect(toolTarget(scope));res.cookies.set(toolCookie(scope),"",cookieSettings(0));return res;}
   try{
     if(!toolPinConfigured())return redirect(toolTarget(scope,"unavailable"));
     if(!await limitLogin(loginKey(req,"protected-tool"),6))return redirect(toolTarget(scope,"limit"));
     if(!await verifyToolPin(data.get("pin")))return redirect(toolTarget(scope,"invalid"));
     const res=redirect(toolTarget(scope));res.cookies.set(toolCookie(scope),makeToolSession(scope),cookieSettings(TOOL_AGE));return res;
   }catch{return redirect(toolTarget(scope,"unavailable"));}
 }
 if(action==="api/login"){
   if(Number(req.headers.get("content-length")||0)>4096||!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return json({error:"Invalid sign-in request."},400);
   const raw=await req.text();if(raw.length>4096)return json({error:"Invalid sign-in request."},400);
   const data=new URLSearchParams(raw),p=data.get("view"),v=p==="cook"||p==="cost"?p:"";
   try{
     if(!await limitLogin(loginKey(req)))return redirect(loginUrl(v,"limit"));
     const current=await login(data.get("password"));
     if(!current)return redirect(loginUrl(v,"invalid"));
     if(publicCostingEnabled()&&current!=="admin")return redirect(loginUrl(v,"owner"));
     const res=redirect(target(v));res.cookies.set(COOKIE,makeSession(current),cookieSettings(AGE));return res;
   }catch{return redirect(loginUrl(v,"unavailable"));}
 }
 if(action==="api/logout"){
   const res=redirect(publicCostingEnabled()?"/cost-a-menu":"/cost-a-menu/login");res.cookies.set(COOKIE,"",cookieSettings(0));
   res.headers.append("Set-Cookie",COOKIE+"=; Path=/cost-a-menu; Max-Age=0; HttpOnly; Secure; SameSite=Strict");
   res.cookies.set(toolCookie("prices"),"",cookieSettings(0));res.cookies.set(toolCookie("copy"),"",cookieSettings(0));
   if(mode()==="production")res.cookies.set(OWNER_COOKIE,"",cookieSettings(0));return res;
 }
 return json({error:"Not found."},404);
}
