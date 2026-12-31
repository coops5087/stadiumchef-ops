// One atomically replaced, device-local handoff, shared by both calculators.
export const SWEEP_STORAGE="stadiumops-suites-event-planner-v1";
export type SweepTransfer={id:string;event:string;date:string;buffer:0|5|10;prepOrders:Record<string,number>;orderOrders:Record<string,number>;manualCount:number;componentCount:number;generatedAt:string};
export type SweepLine={id:string;name:string;category:string;qty:number;page:number};
export type SweepReport={date:string;time:string;reportDate:string;eventKey:string;fullScope:boolean;pageCount:number;hasNotes:boolean;rows:SweepLine[]};
export type SweepArchive={latest:SweepTransfer;history:SweepSnapshot[]};
export type SweepSnapshot={report:SweepReport;transfer:SweepTransfer;choices:Record<string,Choice>};
export type Choice={target:string;qty:number;review:boolean};
export const choiceKey=(line:SweepLine)=>line.id+":"+line.name.trim().toLowerCase();
export function readTransfer():SweepTransfer|null{
 try{const d=JSON.parse(localStorage.getItem(SWEEP_STORAGE)||"null")?.latest;if(!d||typeof d.id!=="string"||typeof d.event!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||![0,5,10].includes(d.buffer)||!d.prepOrders||!d.orderOrders)return null;return d;}catch{return null}
}
export function rowChanges(previous:SweepReport,current:SweepReport){
 const a=new Map(previous.rows.map(r=>[choiceKey(r),r])),b=new Map(current.rows.map(r=>[choiceKey(r),r]));
 return [...new Set([...a.keys(),...b.keys()])].flatMap(key=>{const old=a.get(key),now=b.get(key),before=old?.qty||0,after=now?.qty||0;return before===after?[]:[{id:(now||old)!.id,name:(now||old)!.name,before,after,delta:after-before}]}).sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta)||x.name.localeCompare(y.name));
}
