export const foodSafetyDocuments = [
  {id:"hot-holding",title:"Hot Holding Log",name:"HOT Holding Log.xlsx",format:"xlsx",worksheet:"Hot",accent:"#e97e82"},
  {id:"hot-holding-batch",title:"Hot Holding Log Batch",name:"HOT Holding Log BATCH.xlsx",format:"xlsx",worksheet:"Hot",accent:"#e97e82"},
  {id:"cold-holding",title:"Cold Holding Log",name:"COLD Holding Log.xlsx",format:"xlsx",worksheet:"Cold",accent:"#92c5f4"},
  {id:"temperature-training",title:"Temperature Log Training",name:"Temperature Log Training.pdf",format:"pdf",worksheet:null,accent:"#9cd9c5"}
] as const;
export function getFoodSafetyDocument(id:string){return foodSafetyDocuments.find(d=>d.id===id)}
export const XLSX_MIME="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
