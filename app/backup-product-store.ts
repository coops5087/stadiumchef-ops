import "server-only";
import {get,put,BlobPreconditionFailedError} from "@vercel/blob";
import {BackupError,createBackupRecord,advanceBackupRecord} from "./backup-product-model";
import {validBackupDate,validBackupId,type BackupRequest,type BackupCreate,type BackupTransition,type BackupResult} from "./backup-product-types";

// One private, conditionally written daily ledger. No other StadiumOps blobs are modified.
const path = (date:string) => "concessions-backup-product-requests/"+date+".json";
const access={access:"private" as const};
function isRecord(record:unknown,date:string): record is BackupRequest {
  if(!record||typeof record!=="object") return false;
  const r=record as BackupRequest;
  return validBackupId(r.id)&&r.date===date&&typeof r.product==="string"&&typeof r.location==="string"&&
    typeof r.requester==="string"&&typeof r.quantity==="number"&&typeof r.unit==="string"&&typeof r.note==="string"&&
    typeof r.requestedAt==="string"&&!Number.isNaN(Date.parse(r.requestedAt))&&
    ["requested","pushing","delivered"].includes(r.status)&&
    (r.status==="requested"||(typeof r.pushedBy==="string"&&typeof r.pushedAt==="string"&&!Number.isNaN(Date.parse(r.pushedAt))))&&
    (r.status!=="delivered"||(typeof r.deliveredBy==="string"&&typeof r.deliveredAt==="string"&&!Number.isNaN(Date.parse(r.deliveredAt))));
}
async function read(date:string) {
  if(!validBackupDate(date)) throw new BackupError("Choose a valid date.");
  const result=await get(path(date),{...access,useCache:false});
  if(!result) return {records:[] as BackupRequest[],etag:""};
  if(result.statusCode!==200) throw new Error("Unable to read backup request ledger");
  const data=await new Response(result.stream).json();
  if(!Array.isArray(data.records)||!data.records.every((r:unknown)=>isRecord(r,date))||new Set(data.records.map((r:BackupRequest)=>r.id)).size!==data.records.length) throw new Error("Invalid backup request ledger");
  return {records:data.records as BackupRequest[],etag:result.blob.etag};
}
export async function backupRequests(date:string) {return (await read(date)).records;}
async function mutate(date:string,id:string,transform:(records:BackupRequest[])=>BackupRequest[]):Promise<BackupResult & {changed:boolean}> {
  for(let attempt=0;attempt<8;attempt++) {
    const old=await read(date),records=transform(old.records);
    const record=records.find(row=>row.id===id);
    if(!record) throw new Error("Missing request");
    if(records===old.records) return {record,records,changed:false};
    try {
      await put(path(date),JSON.stringify({records}),{...access,contentType:"application/json",cacheControlMaxAge:60,
        ...(old.etag?{ifMatch:old.etag,allowOverwrite:true}:{allowOverwrite:false})});
      return {record,records,changed:true};
    } catch(error) {
      if(error instanceof BlobPreconditionFailedError) continue;
      // First-write races or an interrupted response: re-read the ledger before retrying.
      if(!old.etag&&(await read(date)).etag) continue;
      throw error;
    }
  }
  throw new BackupError("The tracker is busy. Try again in a moment.",409);
}
export function requestBackup(input:BackupCreate) {
  return mutate(input.date,input.id,records=>createBackupRecord(records,input));
}
export function transitionBackup(input:BackupTransition) {
  return mutate(input.date,input.id,records=>advanceBackupRecord(records,input));
}
