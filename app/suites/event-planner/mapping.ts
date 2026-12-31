import type {PrepData} from "../prep-calculator/model";
import type {Guide} from "../order-guide/model";
import type {Choice,SweepLine,SweepTransfer,SweepReport} from "./transfer";
export type Preset={name:string;target:string;kind:"matched"|"review"|"component"|"manual";note:string};
export type Mapping=Record<string,Preset>;
export type CatalogItem={id:string;name:string;orderId:string|null;hasPrep:boolean;hasOrder:boolean};
export const keyName=(name:string)=>name.normalize("NFKD").toLowerCase().replace(/&/g,"and").replace(/[^a-z0-9]/g,"");
export function makeCatalog(prep:PrepData,order:Guide):CatalogItem[]{
 const items=prep.items.map(p=>{const matches=order.items.filter(o=>keyName(o.name)===keyName(p.name));const match=matches.length===1?matches[0]:null;return {id:String(p.id),name:p.name,orderId:match?.id??null,hasPrep:!prep.unmapped.includes(p.id),hasOrder:!!match?.ingredients.some(i=>i.amount>0)};});
 return [...items,...order.items.filter(o=>!items.some(i=>i.orderId===o.id)).map(o=>({id:"order:"+o.id,name:o.name,orderId:o.id,hasPrep:false,hasOrder:o.ingredients.some(i=>i.amount>0)}))];
}
export function suggestion(row:SweepLine,mapping:Mapping,catalog:CatalogItem[]):Preset{
 const preset=mapping[row.id];
 if(preset&&keyName(preset.name)===keyName(row.name)){
  if(preset.target==="covered"||preset.target==="manual")return preset;
  const item=catalog.find(c=>c.id===preset.target);
  if(!item)return {...preset,target:"manual",kind:"manual",note:"Recipe unavailable in the protected catalog."};
  if(!item.hasPrep||!item.hasOrder)return {...preset,kind:"review",note:[preset.note,!item.hasPrep?"No prep tasks in reference.":"",!item.hasOrder?"No verified purchasing calculation.":""].filter(Boolean).join(" ")};
  return preset;
 }
 if(!preset&&!/^(bread|condiments?)$/i.test(row.category)){
  const exact=catalog.filter(c=>keyName(c.name)===keyName(row.name));
  if(exact.length===1)return {name:row.name,target:exact[0].id,kind:"review",note:"New item number with an exact catalog name. Confirm serving size and menu-order quantity."};
 }
 return {name:row.name,target:"manual",kind:"manual",note:preset?"Item description changed for this number. Verify the item before mapping.":"New item number — choose the corresponding full menu order, or leave for manual handling."};
}
export function aggregate(report:SweepReport,choices:Record<string,Choice>,catalog:CatalogItem[]){
 const prepOrders:Record<string,number>={},orderOrders:Record<string,number>={};let manualCount=0,componentCount=0;
 const totals:Record<string,number>={},unavailable=new Set<string>();
 for(const row of report.rows){
  const choice=choices[row.id];if(!choice)throw Error("Review all imported rows.");
  const qty=choice.qty;if(!Number.isSafeInteger(qty)||qty<0||qty>9999)throw Error("Each confirmed menu quantity must be a whole number from 0 to 9,999.");
  if(choice.target==="manual"){manualCount++;continue;}if(choice.target==="covered"){componentCount++;continue;}
  const item=catalog.find(c=>c.id===choice.target);if(!item)throw Error("A selected recipe is no longer available.");
  if(!qty)continue;totals[item.id]=(totals[item.id]||0)+qty;if(totals[item.id]>9999)throw Error("Combined quantity exceeds the prep calculator limit.");
  if(!item.hasPrep||!item.hasOrder)unavailable.add(item.id);
 }
 for(const item of catalog){const qty=totals[item.id];if(!qty)continue;if(/^\d+$/.test(item.id))prepOrders[item.id]=qty;if(item.orderId)orderOrders[item.orderId]=(orderOrders[item.orderId]||0)+qty;}
 // Base proxy is never inferred silently; review-confirmed choice drives both.
 if((totals["38"]||0)+(totals["39"]||0)>(totals["34"]||0))throw Error("Nacho upgrades exceed base orders. Confirm the actual total base nacho orders or mark the upgrades for manual review.");
 return {prepOrders,orderOrders,manualCount,componentCount,totals,unavailable:[...unavailable]};
}
export function buildTransfer(report:SweepReport, choices:Record<string,Choice>, catalog:CatalogItem[],event:string,buffer:0|5|10,id:string,generatedAt:string):SweepTransfer{
 const result=aggregate(report,choices,catalog);
 if(!Object.keys(result.prepOrders).length||!Object.keys(result.orderOrders).length)throw Error("Choose at least one supported menu item for each calculator.");
 return {id,event:event.trim().slice(0,140),date:report.date,buffer,prepOrders:result.prepOrders,orderOrders:result.orderOrders,manualCount:result.manualCount+result.unavailable.length,componentCount:result.componentCount,generatedAt};
}
