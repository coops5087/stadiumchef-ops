/** Update this catalog to add new concession products or stand locations. */
export const BACKUP_PRODUCTS = ["Chicken Tenders", "Chicken Wings", "French Fries", "Burgers", "Hotdog", "Hotdog Buns", "Burger Buns"] as const;
export const BACKUP_LOCATIONS = ["115 West Nest", "120 Commissary Kitchen", "H&F Burger", "Fresh Mex", "ATL Grill", "Fanfare"] as const;
export const BACKUP_UNITS = ["Cases", "Bags", "Boxes", "Each", "Lbs", "Trays", "Packs"] as const;
export const BACKUP_SOURCES = ["Warehouse", "Cooler", "Freezer", "Multiple areas"] as const;
export const BACKUP_PATH = "/concessions/warehouse/backup-product-request";
export const BACKUP_FULFILLMENT_PATH = BACKUP_PATH + "/fulfillment";
export const BACKUP_API = "/api/backup-product-requests";
export const BACKUP_DAILY_LIMIT = 1200;

export type BackupStatus = "requested" | "pushing" | "delivered";
export type BackupRequest = {
  id: string; date: string; eventId?: string; product: string; location: string; quantity: number; unit: string;
  requester: string; note: string; requestedAt: string;
  status: BackupStatus; pushedBy?: string; pushedAt?: string; source?: string;
  deliveredBy?: string; deliveredAt?: string;
};
export type BackupCreate = Pick<BackupRequest, "id"|"date"|"eventId"|"product"|"location"|"quantity"|"unit"|"requester"|"note">;
export type BackupTransition = { id: string; date: string; eventId?: string; action: "push"|"deliver"; actor: string; source?: string };
export type BackupReceipt = Pick<BackupRequest,"id"|"date"|"eventId"|"product"|"location"|"quantity"|"unit"|"requestedAt">;
export type BackupResult = { record: BackupRequest; records: BackupRequest[] };
export type BackupEvent = {id:string; name:string; date:string; openedAt:string; closedAt?:string};
export type BackupEventLedger = {event:BackupEvent; records:BackupRequest[]};
export type BackupPublicEvent = Pick<BackupEvent,"id"|"name"|"date">;
export type BackupEventHistory = {id:string; name:string; date:string; closedAt?:string; total?:number; outstanding?:number; legacy?:boolean};
export const BACKUP_LABELS: Record<BackupStatus, string> = {requested:"Requested",pushing:"Pushing to stand",delivered:"Delivered"};
export const BACKUP_ORDER: BackupStatus[] = ["requested","pushing","delivered"];

export function backupDate(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now).map(p=>[p.type,p.value]));
  return parts.year+"-"+parts.month+"-"+parts.day;
}
export function validBackupDate(value: unknown): value is string {
  if(typeof value!=="string" || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(value+"T12:00:00Z");
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0,10)===value;
}
export function validBackupId(value: unknown): value is string {
  return typeof value==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function backupTime(iso: string) {
  return new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"}).format(new Date(iso))+" ET";
}
export function backupDateLabel(date: string) {
  return new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short",month:"short",day:"numeric",year:"numeric"}).format(new Date(date+"T12:00:00Z"));
}
export function backupTimestamp(iso: string, date: string) {
  return (backupDate(new Date(iso))===date?"":backupDateLabel(backupDate(new Date(iso)))+" · ")+backupTime(iso);
}

