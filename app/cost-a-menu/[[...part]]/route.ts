import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { configured, role, mode, login, makeSession, COOKIE, AGE, requestOrigin, loginKey } from "../_server/auth";
import { OWNER_COOKIE } from "../../one-sheet-auth";
import { getPrices, getRecipes, limitLogin, write, stage, loadBook, cleanStage, Conflict } from "../_server/store";
import { mutate, Invalid } from "../_server/recipes";
import { importPrices } from "../_server/import-prices";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
type Ctx={params:Promise<{part?:string[]}>};
const secureHeaders={
 "Cache-Control":"private, no-store, max-age=0",
 "Pragma":"no-cache","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow",
 "X-Frame-Options":"DENY",
 "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
};
function json(data:unknown,status=200){return NextResponse.json(data,{status,headers:secureHeaders});}
function html(data:string,status=200){return new NextResponse(data,{status,headers:{...secureHeaders,"Content-Type":"text/html; charset=utf-8"}});}
function redirect(req:NextRequest,path:string){return new NextResponse(null,{status:303,headers:{...secureHeaders,Location:path}});}
const esc=(s:any)=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const assets=join(process.cwd(),"app","cost-a-menu","_module");
const preview=()=>mode()==="preview"?'<div class="preview">TEST VERSION · Use fictional prices only. Nothing here changes Stadium Ops production.</div>':"";
const commonCss=`
:root{color-scheme:dark;background:#0a0b0c;color:#f6f6f7;font-family:Arial,Helvetica,sans-serif}*{box-sizing:border-box}body{margin:0}main{max-width:760px;margin:auto;padding:24px 18px 50px}.brand{text-align:center;font-size:23px;font-weight:900;letter-spacing:.06em;margin-bottom:24px}.brand b{color:#e2343d}a{color:#f4f4f5;text-decoration:none}a:hover{text-decoration:underline}.nav{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;margin-bottom:18px}.nav a{font-weight:700;font-size:14px}.panel{border:1px solid #4f292d;border-top:4px solid #c03540;border-radius:8px;background:linear-gradient(145deg,#211719,#151619);padding:24px;margin-top:15px}h1{font-size:clamp(26px,5vw,37px);line-height:1.08;margin:0 0 12px}h2{font-size:21px}p{color:#c5c4c8;line-height:1.55}label{display:block;font-weight:700;margin:20px 0 7px}input{width:100%;color:white;background:#101114;border:1px solid #5c5b60;border-radius:5px;padding:13px;font:16px Arial,sans-serif}button{background:#a6222b;color:white;min-height:44px;padding:12px 18px;border:1px solid #d75b64;border-radius:5px;font:700 15px Arial,sans-serif;cursor:pointer}button:disabled{opacity:.5;cursor:not-allowed}.action{display:block;width:100%;margin-top:20px}.small{background:#1e2023;border:1px solid #4f5055}.preview{padding:10px;border:1px solid #946b2f;background:#2e2112;border-radius:5px;font-size:14px;color:#ffd49a}.error{color:#ffb3b6;background:#341a1c;padding:12px;border-radius:3px}.status{padding:13px;background:#1c2223;border:1px solid #3e5556;border-radius:5px;line-height:1.5}.muted{font-size:14px;color:#b5b6ba}input:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid white;outline-offset:3px}
`;
function shell(title:string,body:string){return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | Stadium Ops</title><style>'+commonCss+'</style></head><body><main><div class="brand">STADIUM <b>OPS</b></div>'+body+'</main></body></html>';}
function loginPage(req:NextRequest,status=200){
 const target=req.nextUrl.searchParams.get("next")==="admin"?"admin":"menu";
 const error=req.nextUrl.searchParams.get("error");
 return html(shell("Cost a Menu Sign In",'<div class="nav"><a href="/">← BACK TO DASHBOARD</a></div>'+preview()+'<section class="panel"><h1>'+(target==="admin"?"Vendor Price Administration":"Cost a Menu")+'</h1><p>'+(target==="admin"?"Administrator access only.":"Sign in to access culinary costing and vendor prices.")+'</p>'+(error?'<p class="error" role="alert">'+(error==="limit"?"Too many attempts. Try again in 10 minutes.":error==="unavailable"?"Sign-in service unavailable. Please try again.":"Incorrect password or insufficient access.")+'</p>':'')+'<form method="post" action="/cost-a-menu/api/login"><input type="hidden" name="next" value="'+target+'"><label for="password">Password</label><input id="password" name="password" type="password" required maxlength="128" autocomplete="current-password" autofocus><button class="action" type="submit">Sign in</button></form></section>'),status);
}
const blocked=()=>html(shell("Access restricted",'<div class="nav"><a href="/cost-a-menu">← BACK</a></div><section class="panel"><h1>Administrator access required</h1><p>Only an administrator can update vendor prices.</p><a href="/cost-a-menu/login?next=admin">Sign in as administrator →</a></section>'),403);
const unavailable=()=>html(shell("Cost a Menu",'<div class="nav"><a href="/">← BACK TO DASHBOARD</a></div><section class="panel"><h1>Cost a Menu</h1><p>Secure costing access is not configured for this environment.</p></section>'),503);
const toLogin=(req:NextRequest,admin=false)=>redirect(req,"/cost-a-menu/login"+(admin?"?next=admin":""));

export async function GET(req:NextRequest,ctx:Ctx){
 const part=(await ctx.params).part||[], action=part.join("/");
 if(!configured())return action.startsWith("api/")||action.startsWith("assets/")?json({error:"Costing unavailable."},503):unavailable();
 const r=role(req);
 if(action==="login"){if(r&&(req.nextUrl.searchParams.get("next")!=="admin"||r==="admin"))return redirect(req,req.nextUrl.searchParams.get("next")==="admin"?"/cost-a-menu/admin":"/cost-a-menu");return loginPage(req);}
 if(action===""||action==="admin"){
   if(!r)return toLogin(req,action==="admin");
   if(action==="admin"){
     if(r!=="admin")return blocked();
     let current="No price list has been uploaded.";
     try{const p=await getPrices();if(p.data.rows.length)current=p.data.rows.length.toLocaleString()+" items · Vendor "+(p.data.asOf.weekly||"date unavailable")+" · MOG "+(p.data.asOf.mog||"date unavailable");}catch{current="Could not connect to private storage. Try again.";}
     return html(shell("Vendor Price Administration",'<div class="nav"><a href="/cost-a-menu">← BACK TO COST A MENU</a><form method="POST" action="/cost-a-menu/api/logout"><button class="small" type="submit">Sign out</button></form></div>'+preview()+'<section class="panel"><h1>Vendor Price Administration</h1><p>Upload the current weekly vendor price sheet and MOG price list together. The MOG price takes precedence. The existing list is kept if validation fails.</p><p id="current" class="status">'+esc(current)+'</p><form id="upload"><label for="weekly">Weekly vendor price sheet</label><input id="weekly" type="file" accept=".xlsx" required><label for="mog">MOG price list</label><input id="mog" type="file" accept=".xlsx" required><p class="muted">Choose the two .xlsx files (up to 16 MB each). Spreadsheets are staged privately and the processed list is stored securely.</p><button class="action" id="publish" type="submit">Publish vendor prices</button></form><p class="status" role="status" id="upload-status">Ready for upload.</p></section><script src="/cost-a-menu/assets/admin-client.js" defer></script>'));
   }
   const body=(await readFile(join(assets,"index.html"),"utf8")).replace("<!--ADMIN_LINK-->",r==="admin"?'<a class="admin-link" href="/cost-a-menu/admin">Manage vendor prices →</a>':"").replace("<!--PREVIEW-->",preview());
   return html(body);
 }
 if(action.startsWith("assets/")){
   if(!r)return json({error:"Sign in required."},401);
   const f=part.length===2?part[1]:"";
   if(!["costing.js","prices.js","client.js","admin-client.js"].includes(f))return json({error:"Not found."},404);
   if(f==="admin-client.js"&&r!=="admin")return json({error:"Administrator access required."},403);
   return new NextResponse(await readFile(join(assets,f),"utf8"),{headers:{...secureHeaders,"Content-Type":"application/javascript; charset=utf-8"}});
 }
 if(action==="api/prices"||action==="api/recipes"){
   if(!r)return json({error:"Sign in required."},401);
   try{return json(action==="api/prices"?(await getPrices()).data:(await getRecipes()).data);}
   catch{return json({error:"Private storage unavailable. Try again."},503);}
 }
 return json({error:"Not found."},404);
}
function cookieSettings(maxAge:number){return {httpOnly:true,secure:true,sameSite:"strict" as const,path:"/cost-a-menu",maxAge};}
function authError(req:NextRequest,admin:boolean,error:string){return redirect(req,"/cost-a-menu/login?"+(admin?"next=admin&":"")+"error="+error);}
const validId=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
async function smallJson(req:NextRequest,max:number){if(!req.headers.get("content-type")?.startsWith("application/json")||Number(req.headers.get("content-length")||0)>max)throw new Invalid("Invalid request.");const bytes=await req.arrayBuffer();if(bytes.byteLength>max)throw new Invalid("Request too large.");try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new Invalid("Invalid request.");}}
export async function POST(req:NextRequest,ctx:Ctx){
 const action=((await ctx.params).part||[]).join("/");
 if(!configured())return json({error:"Costing unavailable."},503);
 if(!requestOrigin(req))return json({error:"Open Cost a Menu directly in Stadium Ops."},403);
 if(action==="api/login"){
   if(Number(req.headers.get("content-length")||0)>4096||!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return json({error:"Invalid sign-in request."},400);
   const raw=await req.text();if(raw.length>4096)return json({error:"Invalid sign-in request."},400);
   const data=new URLSearchParams(raw),admin=data.get("next")==="admin";
   try{
     if(!await limitLogin(loginKey(req)))return authError(req,admin,"limit");
     const r=await login(data.get("password"));
     if(!r||(admin&&r!=="admin"))return authError(req,admin,"invalid");
     const res=redirect(req,admin?"/cost-a-menu/admin":"/cost-a-menu");res.cookies.set(COOKIE,makeSession(r),cookieSettings(AGE));return res;
   }catch{return authError(req,admin,"unavailable");}
 }
 if(action==="api/logout"){
   const res=redirect(req,"/cost-a-menu/login");res.cookies.set(COOKIE,"",cookieSettings(0));
   if(mode()==="production")res.cookies.set(OWNER_COOKIE,"",{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:0});return res;
 }
 const r=role(req);
 if(!r)return json({error:"Sign in required."},401);
 if(action==="api/recipes"){
   try{return json(await mutate(await smallJson(req,200_000)));}
   catch(e){return e instanceof Conflict?json({error:e.message},409):e instanceof Invalid?json({error:e.message},400):json({error:"Unable to save to the shared list. Your draft was not saved."},503);}
 }
 if(action==="api/stage"||action==="api/publish"){
   if(r!=="admin")return json({error:"Administrator access required."},403);
   if(action==="api/stage"){
     const q=req.nextUrl.searchParams,id=q.get("id"),kind=q.get("kind"),raw=q.get("index");
     if(!validId(id)||!["weekly","mog"].includes(kind)||!/^\d$/.test(raw||"")||Number(raw)>7||req.headers.get("content-type")!=="application/octet-stream")return json({error:"Invalid upload part."},400);
     if(Number(req.headers.get("content-length")||0)>2_000_000)return json({error:"Upload part too large."},413);
     const data=new Uint8Array(await req.arrayBuffer());if(!data.length||data.length>2_000_000)return json({error:"Invalid upload size."},400);
     try{await stage(id,kind,Number(raw),data);return json({ok:true});}catch{return json({error:"Private upload failed. Try again."},503);}
   }
   let body:any;
   try{body=await smallJson(req,2000);}catch{return json({error:"Invalid upload request."},400);}
   if(!validId(body?.id)||![body.weekly,body.mog].every(n=>Number.isInteger(n)&&n>=1&&n<=8))return json({error:"Invalid workbook upload."},400);
   try {
     const [weekly,mog,current]=await Promise.all([loadBook(body.id,"weekly",body.weekly),loadBook(body.id,"mog",body.mog),getPrices()]);
     let data;
     try{data=importPrices(weekly,mog,current.data,mode()==="preview");}catch(e){return json({error:(e instanceof Error?e.message:"Unable to read the workbooks. Existing prices were kept.").slice(0,300)},400);}
     await write("prices.json",data,current.etag);
     return json({ok:true,count:data.rows.length,asOf:data.asOf});
   }catch(e){return e instanceof Conflict?json({error:e.message},409):json({error:"Private storage update failed. Existing prices were kept; upload both workbooks again."},503);}
   finally {try{await cleanStage(body.id,body.weekly,body.mog);}catch{/* staging remains private */}}
 }
 return json({error:"Not found."},404);
}
