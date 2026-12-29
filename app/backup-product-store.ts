import "server-only";
import {get,put,BlobPreconditionFailedError} from "@vercel/blob";
import {BackupError,createBackupRecord,advanceBackupRecord} from "./backup-product-model";
import {readBackupBlobForWrite,pauseBackupRetry} from "./backup-blob-version";
import {validBackupDate,validBackupId,type BackupRequest,type BackupCreate,type BackupTransition,type BackupResult} from "./backup-product-types";

// One private, conditionally written daily ledger. No other StadiumOps blobs are modified.
const path = (date:string) => "concessions-backup-product-requests/"+date+".json";
const access={access:"private" as const};
export function isBackupRecord(record:unknown,date:string): record is BackupRequest {
  if(!record||typeof record!=="object") return false;
  const r=record as BackupRequest;
  return validBackupId(r.id)&&r.date===date&&typeof r.product==="string"&&typeof r.location==="string"&&
    typeof r.requester==="string"&&typeof r.quantity==="number"&&typeof r.unit==="string"&&typeof r.note==="string"&&
    typeof r.requestedAt==="string"&&!Number.isNaN(Date.parse(r.requestedAt))&&
    ["requested","pushing","delivered"].includes(r.status)&&
    (r.status==="requested"||(typeof r.pushedBy==="string"&&typeof r.pushedAt==="string"&&!Number.isNaN(Date.parse(r.pushedAt))))&&
    (r.status!=="delivered"||(typeof r.deliveredBy==="string"&&typeof r.deliveredAt==="string"&&!Number.isNaN(Date.parse(r.deliveredAt))));
}
async function read(date:string,forWrite=false) {
  if(!validBackupDate(date)) throw new BackupError("Choose a valid date.");
  const version=forWrite?await readBackupBlobForWrite(path(date)):null;
  const result=forWrite?null:await get(path(date),{...access,useCache:false});
  if(!version&&!result) return {records:[] as BackupRequest[],etag:""};
  if(result&&result.statusCode!==200) throw new Error("Unable to read backup request ledger");
  const data=version?version.data:await new Response(result!.stream).json();
  if(!Array.isArray(data.records)||!data.records.every((r:unknown)=>isBackupRecord(r,date))||new Set(data.records.map((r:BackupRequest)=>r.id)).size!==data.records.length) throw new Error("Invalid backup request ledger");
  return {records:data.records as BackupRequest[],etag:version?.etag??result!.blob.etag};
}
export async function backupRequests(date:string) {return (await read(date)).records;}
async function mutate(date:string,id:string,transform:(records:BackupRequest[])=>BackupRequest[]):Promise<BackupResult & {changed:boolean}> {
  for(let attempt=0;attempt<10;attempt++) {
    let creating=false;
    try {
      const old=await read(date,true),records=transform(old.records);
      const record=records.find(row=>row.id===id);
      if(!record) throw new Error("Missing request");
      if(records===old.records) return {record,records,changed:false};
      creating=!old.etag;
      await put(path(date),JSON.stringify({records}),{...access,contentType:"application/json",cacheControlMaxAge:60,
        ...(old.etag?{ifMatch:old.etag,allowOverwrite:true}:{allowOverwrite:false})});
      return {record,records,changed:true};
    } catch(error) {
      if(error instanceof BlobPreconditionFailedError||(creating&&error instanceof Error&&/already exists/i.test(error.message))){
        await pauseBackupRetry(attempt);continue;
      }
      throw error;
    }
  }
  console.warn("Backup request save: storage version changed repeatedly");
  throw new BackupError("The request could not be saved yet. Tap Send request again to retry.",409);
}
export function requestBackup(input:BackupCreate) {
  return mutate(input.date,input.id,records=>createBackupRecord(records,input));
}
export function transitionBackup(input:BackupTransition) {
  return mutate(input.date,input.id,records=>advanceBackupRecord(records,input));
}
