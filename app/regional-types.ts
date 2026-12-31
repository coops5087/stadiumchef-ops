export const REGIONAL_PATH="/regional";
export const REGIONAL_API="/api/regional";
export const REGIONAL_ACCOUNTS=[
 {id:"mercedes-benz-stadium",name:"Mercedes-Benz Stadium",city:"Atlanta, GA",enabled:true},
 {id:"state-farm-arena",name:"State Farm Arena",city:"Atlanta, GA",enabled:false},
 {id:"washington-commanders",name:"Washington Commanders",city:"",enabled:false},
 {id:"baltimore-ravens",name:"Baltimore Ravens",city:"",enabled:false},
] as const;
export const ACTIVE_ACCOUNT=REGIONAL_ACCOUNTS[0].id;
export const MAX_TASTINGS=100;
export const MAX_REGIONAL_PHOTO=600_000;
export const VISIT_ID=/^\d{13}-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const ITEM_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type TastingInput={id:string;food:string;location:string;taster:string;notes:string};
export type Tasting=TastingInput & {createdAt:string;photo:boolean};
export type Visit={id:string;account:typeof ACTIVE_ACCOUNT;title:string;lead:string;createdAt:string;updatedAt:string;submittedAt:string|null;revision:number;items:Tasting[]};
export type VisitSummary=Omit<Visit,"items"> & {count:number;foods:string[];search:string};
export function regionalStamp(value:string){return new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(value))+" ET";}
export function regionalDate(value:string){return new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"long",day:"numeric",year:"numeric"}).format(new Date(value));}
export function visitRef(id:string){return "TGD-"+id.split("-")[1].toUpperCase();}
export function regionalPhotoUrl(visit:string,item:string){return REGIONAL_API+"/photo?visit="+encodeURIComponent(visit)+"&item="+encodeURIComponent(item);}
