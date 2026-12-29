import {BACKUP_PRODUCTS,BACKUP_LOCATIONS,BACKUP_UNITS,BACKUP_SOURCES,BACKUP_DAILY_LIMIT,backupDate,validBackupDate,validBackupId,type BackupCreate,type BackupRequest,type BackupTransition} from "./backup-product-types";

export class BackupError extends Error { constructor(message: string, public status=400) { super(message); } }
const text = (x: unknown, max: number) => typeof x==="string" ? x.trim().replace(/[\x00-\x1f\x7f]/g," ").replace(/\s+/g," ").slice(0,max) : "";
function option(value: unknown, entries: readonly string[], message: string) {
  if(typeof value!=="string" || !entries.includes(value)) throw new BackupError(message);
  return value;
}
function identity(body: Record<string,unknown>) {
  if(body.eventId!==undefined&&!validBackupId(body.eventId)) throw new BackupError("Choose a valid event.");
  if(!validBackupId(body.id)||!validBackupDate(body.date)||(!body.eventId&&body.date>backupDate())) throw new BackupError("Choose a valid request and date.");
  return {id:body.id,date:body.date,...(validBackupId(body.eventId)?{eventId:body.eventId}:{})};
}
export function parseBackupCreate(body: Record<string,unknown>): BackupCreate {
  const identityFields=identity(body);
  const product=option(body.product,BACKUP_PRODUCTS,"Choose a product.");
  const location=option(body.location,BACKUP_LOCATIONS,"Choose a concession stand.");
  const unit=option(body.unit,BACKUP_UNITS,"Choose a unit.");
  const quantity=body.quantity;
  if(typeof quantity!=="number"||!Number.isFinite(quantity)||quantity<=0||quantity>9999||Math.abs(quantity*100-Math.round(quantity*100))>0.000001) throw new BackupError("Enter a quantity between 0.01 and 9,999 (up to two decimals).");
  const requester=text(body.requester,80);
  if(!requester) throw new BackupError("Enter the name of the person requesting the product.");
  return {...identityFields,product,location,unit,quantity,requester,note:text(body.note,250)};
}
export function parseBackupTransition(body: Record<string,unknown>): BackupTransition {
  const identityFields=identity(body);
  if(body.action!=="push"&&body.action!=="deliver") throw new BackupError("Choose a valid action.");
  const actor=text(body.actor,80);
  if(!actor) throw new BackupError("Enter your name to confirm.");
  const source=body.action==="push"&&body.source?option(body.source,BACKUP_SOURCES,"Choose a valid pick location."):undefined;
  return {...identityFields,action:body.action,actor,source};
}
export function createBackupRecord(records: BackupRequest[], input: BackupCreate, now = new Date()) {
  const existing=records.find(record=>record.id===input.id);
  if(existing) {
    if((Object.keys(input) as (keyof BackupCreate)[]).every(key=>existing[key]===input[key])) return records;
    throw new BackupError("This request already exists. Refresh and try a new request.",409);
  }
  if(!input.eventId&&input.date!==backupDate(now)) throw new BackupError("The date has changed. Refresh today's tracker before creating a request.",409);
  if(records.length>=BACKUP_DAILY_LIMIT) throw new BackupError("The request limit for this event or date has been reached.",429);
  return [...records,{...input,status:"requested" as const,requestedAt:now.toISOString()}];
}
export function advanceBackupRecord(records: BackupRequest[], input: BackupTransition, now = new Date()) {
  const existing=records.find(record=>record.id===input.id);
  if(!existing) throw new BackupError("Request not found. Refresh the tracker.",404);
  if(input.action==="push") {
    if(existing.status!=="requested") {
      // A retry after a lost response must not duplicate or overwrite the first confirmation.
      if(existing.pushedBy===input.actor&&(existing.source||"")===(input.source||"")) return records;
      throw new BackupError("This product is already being pushed or has been delivered. Refresh the tracker.",409);
    }
    return records.map(record=>record.id===input.id?{...record,status:"pushing" as const,pushedBy:input.actor,pushedAt:now.toISOString(),source:input.source}:record);
  }
  if(existing.status==="delivered") {
    if(existing.deliveredBy===input.actor) return records;
    throw new BackupError("This request has already been delivered. Refresh the tracker.",409);
  }
  if(existing.status!=="pushing") throw new BackupError("The warehouse must confirm the push before the stand can confirm delivery.",409);
  return records.map(record=>record.id===input.id?{...record,status:"delivered" as const,deliveredBy:input.actor,deliveredAt:now.toISOString()}:record);
}
