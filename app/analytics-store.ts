import "server-only";
import {createHmac} from "node:crypto";
import {get,list,put,BlobPreconditionFailedError} from "@vercel/blob";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {FEATURES,TASKS,SHARDS,PER_SHARD_CAP,MONTH_CAP,DAILY_DEVICE_CAP,DAILY_BATCH_CAP,BATCH_CAP,dayKey,validDay,countTotal,isAction,offsetDay,type Counts,type Action,type AnalyticsBatch,type AnalyticsReport,type DayStat,type Feature,type Task} from "./analytics-types";

const prefix="stadiumops-analytics/v1/";
const access={access:"private" as const};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type DeviceDay={home:boolean;total:number;batches:string[]};
type Day={devices:Record<string,DeviceDay>;counts:Counts};
export type Ledger={v:1;month:string;shard:number;total:number;days:Record<string,Day>};
export function parseBatch(raw:unknown):AnalyticsBatch|null{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  const row=raw as Record<string,unknown>;
  if(Object.keys(row).sort().join(",")!=="counts,device,home,id"||typeof row.device!=="string"||!uuid.test(row.device)||typeof row.id!=="string"||!uuid.test(row.id)||typeof row.home!=="boolean"||!row.counts||typeof row.counts!=="object"||Array.isArray(row.counts))return null;
  const counts:Counts={};
  for(const [key,n] of Object.entries(row.counts)){if(!isAction(key)||!Number.isSafeInteger(n)||Number(n)<1||Number(n)>BATCH_CAP||(key==="open"&&n!==1))return null;counts[key]=Number(n);}
  if(countTotal(counts)<1||countTotal(counts)>BATCH_CAP)return null;
  return {device:row.device,id:row.id,home:row.home,counts};
}
function hashDevice(device:string){
  const secret=process.env.ONE_SHEET_OWNER_PASSWORD_HASH;
  if(!secret)throw Error("Analytics unavailable");
  return createHmac("sha256",secret).update("stadiumops-analytics-v1:"+device.toLowerCase()).digest("hex").slice(0,32);
}
function ledgerPath(month:string,shard:number){return prefix+month+"/"+shard+".json";}
function checkLedger(raw:unknown,month:string,shard:number):Ledger {
  if(!raw||typeof raw!=="object")throw Error("Invalid analytics ledger");
  const row=raw as Ledger;
  if(row.v!==1||row.month!==month||row.shard!==shard||!Number.isSafeInteger(row.total)||row.total<0||row.total>PER_SHARD_CAP||!row.days||typeof row.days!=="object")throw Error("Invalid analytics ledger");
  return row;
}
export function addBatch(ledger:Ledger,day:string,hash:string,batch:AnalyticsBatch):{ledger:Ledger;result:"saved"|"duplicate"|"month-limit"|"day-limit"}{
  const count=countTotal(batch.counts);
  const existing=ledger.days[day],device=existing?.devices[hash];
  if(device?.batches.includes(batch.id))return {ledger,result:"duplicate"};
  if(ledger.total+count>PER_SHARD_CAP)return {ledger,result:"month-limit"};
  if((device?.total||0)+count>DAILY_DEVICE_CAP||(device?.batches.length||0)>=DAILY_BATCH_CAP)return {ledger,result:"day-limit"};
  const updated:Day={devices:{...existing?.devices,[hash]:{home:!!device?.home||batch.home,total:(device?.total||0)+count,batches:[...(device?.batches||[]),batch.id]}},counts:{...existing?.counts}};
  for(const [key,n] of Object.entries(batch.counts))updated.counts[key as Action]=(updated.counts[key as Action]||0)+n;
  return {ledger:{...ledger,total:ledger.total+count,days:{...ledger.days,[day]:updated}},result:"saved"};
}
export async function writeAnalytics(batch:AnalyticsBatch,day=dayKey()){
  const hash=hashDevice(batch.device),shard=Number.parseInt(hash[0],16),month=day.slice(0,7),path=ledgerPath(month,shard);
  for(let attempt=0;attempt<4;attempt++){
    let creating=false;
    try{
      const version=await readBackupBlobForWrite(path);
      const current=version?checkLedger(version.data,month,shard):{v:1 as const,month,shard,total:0,days:{}};
      const {ledger,result}=addBatch(current,day,hash,batch);
      if(result!=="saved")return result;
      creating=!version;
      await put(path,JSON.stringify(ledger),{...access,contentType:"application/json",cacheControlMaxAge:60,...(version?{ifMatch:version.etag,allowOverwrite:true}:{allowOverwrite:false})});
      return result;
    }catch(err){if(err instanceof BlobPreconditionFailedError||(creating&&err instanceof Error&&/already exists/i.test(err.message))){await pauseBackupRetry(attempt);continue;}throw err;}
  }
  // Analytics is intentionally best effort; never delay an operational action.
  return "busy" as const;
}
export function aggregate(ledgers:Ledger[],from:string,to:string,today:string):AnalyticsReport{
  const life=new Set<string>(),lifeHome=new Set<string>(),seenBefore=new Set<string>(),selected=new Set<string>(),home=new Set<string>();
  const dayDevices=new Map<string,Set<string>>(),dayHome=new Map<string,Set<string>>();
  const days=new Map<string,DayStat>(),counts:Counts={};
  let firstTracked:string|null=null,monthEvents=0,limitedShards=0;
  for(const ledger of ledgers){
    if(ledger.month===today.slice(0,7)){monthEvents+=ledger.total;if(ledger.total>=PER_SHARD_CAP-BATCH_CAP+1)limitedShards++;}
    for(const [day,data] of Object.entries(ledger.days)){
      if(!validDay(day)||day>today)continue;
      if(!firstTracked||day<firstTracked)firstTracked=day;
      const inRange=day>=from&&day<=to;
      for(const [device,value] of Object.entries(data.devices)){
        life.add(device);if(value.home)lifeHome.add(device);
        if(day<from)seenBefore.add(device);
        if(!inRange)continue;
        selected.add(device);if(value.home)home.add(device);
        if(!dayDevices.has(day))dayDevices.set(day,new Set());dayDevices.get(day)!.add(device);
        if(value.home){if(!dayHome.has(day))dayHome.set(day,new Set());dayHome.get(day)!.add(device);}
      }
      if(!inRange)continue;
      const stat=days.get(day)||{day,users:0,home:0,opens:0,clicks:0,tasks:0};
      for(const [key,n] of Object.entries(data.counts)){if(!isAction(key))continue;counts[key]=(counts[key]||0)+n;if(key==="open")stat.opens+=n;else if(key.startsWith("click:"))stat.clicks+=n;else stat.tasks+=n;}
      days.set(day,stat);
    }
  }
  for(const [day,stat] of days){stat.users=dayDevices.get(day)?.size||0;stat.home=dayHome.get(day)?.size||0;}
  const features=(Object.keys(FEATURES) as Feature[]).map(id=>({id,count:counts["click:"+id as Action]||0})).filter(x=>x.count>0).sort((a,b)=>b.count-a.count);
  const tasks=(Object.keys(TASKS) as Task[]).map(id=>({id,count:counts["task:"+id as Action]||0}));
  const departments:Record<string,number>={};for(const {id,count} of features){const name=FEATURES[id][1];departments[name]=(departments[name]||0)+count;}
  const returning=[...selected].filter(x=>seenBefore.has(x)).length;
  return {from,to,today,firstTracked,unique:selected.size,home:home.size,browserOnly:selected.size-home.size,newUsers:selected.size-returning,returning,opens:counts.open||0,clicks:features.reduce((s,x)=>s+x.count,0),taskTotal:tasks.reduce((s,x)=>s+x.count,0),lifetimeUnique:life.size,lifetimeHome:lifeHome.size,monthEvents,monthLimit:MONTH_CAP,limitedShards,days:[...days.values()].sort((a,b)=>a.day.localeCompare(b.day)),features,departments:Object.entries(departments).map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count),tasks};
}
export async function analyticsReport(from:string,to:string,today=dayKey()){
  const paths:string[]=[];let cursor:string|undefined;
  do{
    const page=await list({prefix,limit:1000,cursor});
    for(const blob of page.blobs){const m=blob.pathname.slice(prefix.length).match(/^(20\d\d-(?:0[1-9]|1[0-2]))\/(\d{1,2})\.json$/);if(m&&Number(m[2])<SHARDS)paths.push(blob.pathname);}
    cursor=page.hasMore?page.cursor:undefined;
    if(page.hasMore&&!cursor)throw Error("Incomplete analytics history");
  }while(cursor);
  const ledgers:Ledger[]=[];
  // Owner reads only, no background aggregation jobs. Bound simultaneous reads.
  for(let i=0;i<paths.length;i+=8){
    const chunk=await Promise.all(paths.slice(i,i+8).map(async path=>{
      const [month,shard]=path.slice(prefix.length).split("/");
      const result=await get(path,{...access,useCache:false});
      if(!result||result.statusCode!==200)throw Error("Analytics history unavailable");
      return checkLedger(await new Response(result.stream).json(),month,Number.parseInt(shard));
    }));
    ledgers.push(...chunk);
  }
  return aggregate(ledgers,from,to,today);
}
export function reportRange(params:URLSearchParams,today=dayKey()){
  const range=params.get("range")||"30";
  if(range==="all")return {from:"2000-01-01",to:today};
  if(range==="month")return {from:today.slice(0,7)+"-01",to:today};
  if(range==="7"||range==="30")return {from:offsetDay(today,-Number(range)+1),to:today};
  const from=params.get("from"),to=params.get("to");
  if(range==="custom"&&validDay(from)&&validDay(to)&&from<=to&&to<=today)return {from,to};
  return null;
}
