import {NextRequest,NextResponse} from "next/server";
import {ORDER_AUTH_COOKIE,validOrderSession} from "../../../order-guide-auth";
import {sameOrigin} from "../../../one-sheet-auth";
import {readOrderGuide,seedOrderGuide,validateGuide} from "../../../order-guide-store";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=30;
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"}});
export async function POST(request:NextRequest){
 if(!validOrderSession(request.cookies.get(ORDER_AUTH_COOKIE)?.value))return reply({error:"Unlock Suites Order Guide first."},401);
 if(!sameOrigin(request)||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Open Suites Order Guide directly in StadiumOps."},403);
 if(Number(request.headers.get("content-length")||0)>550000)return reply({error:"Import too large."},413);
 try{const raw=await request.text();if(!validateGuide(raw))return reply({error:"The complete approved 66-item migration file is required."},400);
 if(await readOrderGuide())return reply({error:"The guide is already installed."},409);
 await seedOrderGuide(raw);return reply({ok:true,items:66,packs:287});
 }catch{return reply({error:"Could not install the guide. Please retry."},503);}
}
