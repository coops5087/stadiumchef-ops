import {NextRequest,NextResponse} from "next/server";
import {isOwnerSession,OWNER_COOKIE,sameOrigin} from "../../one-sheet-auth";
import {analyticsReport,parseBatch,reportRange,writeAnalytics} from "../../analytics-store";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=30;
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
export async function GET(request:NextRequest){
  if(!isOwnerSession(request.cookies.get(OWNER_COOKIE)?.value))return reply({error:"Sign in to your SC owner dashboard."},401);
  const range=reportRange(request.nextUrl.searchParams);
  if(!range)return reply({error:"Choose a valid date range."},400);
  try{return reply(await analyticsReport(range.from,range.to));}
  catch{return reply({error:"Analytics are temporarily unavailable. Try again."},503);}
}
export async function POST(request:NextRequest){
  if(!sameOrigin(request)||request.headers.get("sec-fetch-site")==="cross-site")return reply({error:"Invalid origin."},403);
  if(request.headers.get("sec-gpc")==="1"||request.headers.get("dnt")==="1")return reply({result:"opted-out"});
  if(!request.headers.get("content-type")?.startsWith("application/json")||Number(request.headers.get("content-length")||0)>4096)return reply({error:"Invalid batch."},400);
  try{
    const raw=await request.text();if(raw.length>4096)return reply({error:"Batch too large."},413);
    let body:unknown;try{body=JSON.parse(raw);}catch{return reply({error:"Invalid batch."},400);}
    const batch=parseBatch(body);if(!batch)return reply({error:"Invalid batch."},400);
    const result=await writeAnalytics(batch);return reply({result},result==="busy"?503:200);
  }catch{return reply({result:"unavailable"},503);}
}
