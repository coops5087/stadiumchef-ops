export const FEATURES = {
  concessions: ["Concessions", "Concessions"], clubs: ["Clubs", "Clubs"], suites: ["Suites", "Suites"], catering: ["Catering", "Catering"],
  warehouse: ["Warehouse", "Warehouse"], "food-safety": ["Food Safety", "Food Safety"],
  "one-sheet": ["Culinary One-Sheet", "Shared Tools"], "culinary-documents": ["Culinary Documents", "Shared Tools"],
  "event-calendar": ["Event Calendar", "Shared Tools"], "cart-tags": ["Cart Tags", "Shared Tools"], heartbeat: ["The Heartbeat", "Shared Tools"],
  "staffing-grids": ["Staffing Grids", "Concessions"], "operational-videos": ["Operational Videos", "Concessions"], "portion-audit": ["Portion Audit", "Concessions"],
  "clubs-builder": ["Clubs Production Tools", "Clubs"], "hot-box": ["Suites Hot Box Tracker", "Suites"],
  "game-day-builds": ["Game Day Builds", "Suites"], "suites-menu-builds": ["Suites Menu Builds", "Suites"],
  "suite-menu-allergens": ["Suite Menu Allergens", "Suites"],
  "suites-event-planner": ["Suites Event Planner", "Suites"],
  "suites-prep-calculator": ["Suites Prep Calculator", "Suites"],
  "suites-order-guide": ["Suites Order Guide", "Suites"],
  "suites-recipe-library": ["Recipe Library", "Suites"],
  "food-error-catch": ["Food Error Catch", "Food Safety"], "food-error-catch-review": ["Review Food Error Catches", "Food Safety"],
  "temperature-log": ["Temperature Log Tracker", "Food Safety"], "food-safety-documents": ["Food Safety Documents", "Food Safety"],
  "backup-request": ["Backup Product Request", "Warehouse"], "backup-tracker": ["Backup Product Tracker", "Warehouse"],
  maintenance: ["Maintenance Request", "Shared Tools"], "maintenance-report": ["Report Equipment Issue", "Shared Tools"], "maintenance-management": ["Maintenance Management", "Shared Tools"],
  "cost-menu": ["Cost A Menu Item", "Shared Tools"] 
} as const;
export const TASKS = {
  "warehouse-request": "Warehouse Requests Sent",
  "warehouse-push": "Warehouse Push Confirmations",
  "warehouse-delivery": "Warehouse Delivery Confirmations",
  "maintenance-report": "Equipment Issues Reported",
  "food-error-catch-report": "Food Error Catches Reported",
  "maintenance-fixed": "Equipment Issues Marked Fixed",
} as const;
export type Feature = keyof typeof FEATURES;
export type Task = keyof typeof TASKS;
export type Action = "open" | `click:${Feature}` | `task:${Task}`;
export type Counts = Partial<Record<Action, number>>;
export type AnalyticsBatch = { device: string; id: string; home: boolean; counts: Counts };
export const SHARDS = 16;
export const PER_SHARD_CAP = 3125;
export const MONTH_CAP = SHARDS * PER_SHARD_CAP;
export const DAILY_DEVICE_CAP = 100;
export const BATCH_CAP = 25;
export const DAILY_BATCH_CAP = 30;
export function isFeature(x:unknown):x is Feature {return typeof x==="string"&&Object.prototype.hasOwnProperty.call(FEATURES,x);}
export function isTask(x:unknown):x is Task {return typeof x==="string"&&Object.prototype.hasOwnProperty.call(TASKS,x);}
export function isAction(x:unknown):x is Action {return typeof x==="string"&&(x==="open"||(x.startsWith("click:")&&isFeature(x.slice(6)))||(x.startsWith("task:")&&isTask(x.slice(5))));}
export const dayKey=(date=new Date())=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
export function validDay(x:unknown):x is string {return typeof x==="string"&&/^20\d{2}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x+"T12:00:00Z"))&&new Date(x+"T12:00:00Z").toISOString().slice(0,10)===x;}
export function offsetDay(day:string,offset:number){const date=new Date(day+"T12:00:00Z");date.setUTCDate(date.getUTCDate()+offset);return date.toISOString().slice(0,10);}
export function countTotal(counts:Counts){return Object.values(counts).reduce((sum,n)=>sum+(n||0),0);}
export type DayStat={day:string;users:number;home:number;opens:number;clicks:number;tasks:number};
export type AnalyticsReport={
  from:string;to:string;today:string;firstTracked:string|null;
  unique:number;home:number;browserOnly:number;newUsers:number;returning:number;opens:number;clicks:number;taskTotal:number;
  lifetimeUnique:number;lifetimeHome:number;monthEvents:number;monthLimit:number;limitedShards:number;
  days:DayStat[];features:{id:Feature;count:number}[];departments:{name:string;count:number}[];
  tasks:{id:Task;count:number}[];
};
