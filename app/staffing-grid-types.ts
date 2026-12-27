export const STAFFING_GRID_MAX_BYTES=4_000_000;
export const STAFFING_GRID_MAX_PAGES=12;
export const STAFFING_GRID_DAILY_LIMIT=40;
export type StaffingGrid={id:string;eventName:string;eventDate:string;title:string;pageCount:number;uploadedAt:string};
export const validGridId=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
export const validEventDate=(value:string)=>{
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+"T12:00:00Z");
 return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;
};
export function cleanGridText(value:unknown,max:number){
 if(typeof value!=="string")return "";
 return value.trim().replace(/\s+/g," ").slice(0,max);
}
export function gridDateLabel(date:string){
 return validEventDate(date)?new Intl.DateTimeFormat("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z")):date;
}
export function gridGroupKey(grid:Pick<StaffingGrid,"eventDate"|"eventName">){return grid.eventDate+"|"+grid.eventName.trim().toLowerCase();}
export function gridFileName(grid:StaffingGrid){
 return (grid.eventDate+"-"+grid.eventName+"-"+grid.title).replace(/[^a-z0-9 _.-]/gi,"").replace(/\s+/g,"-").replace(/\.pdf$/i,"").slice(0,180)+".pdf";
}
export const gridLibraryPath="/concessions/staffing-grids";
export const gridAsset=(id:string,asset:string)=>"/api/staffing-grids/"+id+"/"+asset;
