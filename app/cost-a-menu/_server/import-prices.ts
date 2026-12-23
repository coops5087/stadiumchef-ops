import "server-only";
import * as XLSX from "xlsx";
import pricesModule from "../_module/prices.js";

// Bound ZIP expansion before parsing. This protects the server from corrupted or oversized OOXML archives.
function validateZip(data:Buffer){
  if(data.length<22||data.length>16_000_000||data.readUInt32LE(0)!==0x04034b50)throw new Error("Select a valid .xlsx workbook under 16 MB.");
  let end=-1;
  for(let i=data.length-22;i>=Math.max(0,data.length-65557);i--){if(data.readUInt32LE(i)===0x06054b50&&i+22+data.readUInt16LE(i+20)===data.length){end=i;break;}}
  if(end<0)throw new Error("Workbook ZIP is invalid.");
  const count=data.readUInt16LE(end+10),size=data.readUInt32LE(end+12),start=data.readUInt32LE(end+16);
  if(!count||count>2000||start+size>end)throw new Error("Workbook archive is too large or invalid.");
  let cursor=start,total=0;
  for(let i=0;i<count;i++){
    if(cursor+46>start+size||data.readUInt32LE(cursor)!==0x02014b50)throw new Error("Workbook archive is invalid.");
    const n=data.readUInt32LE(cursor+24);
    total+=n;
    if(n>50_000_000||total>100_000_000)throw new Error("Workbook expands beyond the safe limit.");
    cursor+=46+data.readUInt16LE(cursor+28)+data.readUInt16LE(cursor+30)+data.readUInt16LE(cursor+32);
  }
}
export function importPrices(weeklyBytes:Buffer,mogBytes:Buffer,old:any,preview:boolean) {
  validateZip(weeklyBytes);validateZip(mogBytes);
  const weekly=XLSX.read(weeklyBytes,{type:"buffer"}),mog=XLSX.read(mogBytes,{type:"buffer"});
  if(!weekly.SheetNames.includes("Sysco Prices")&&!weekly.SheetNames.includes("Royal Prices"))throw new Error("The weekly workbook must include the vendor price tabs.");
  if(!mog.SheetNames.includes("All Items"))throw new Error("The MOG workbook must include the All Items tab.");
  // Validate each independently before replacing existing prices.
  const w=pricesModule.build(XLSX,[weekly],null),m=pricesModule.build(XLSX,[mog],null);
  if(!w.rows.length||!m.rows.length)throw new Error("One workbook contains no valid price rows. Existing prices were kept.");
  const result=pricesModule.build(XLSX,[weekly,mog],old);
  if(!preview && result.rows.length<100)throw new Error("Fewer than 100 priced items were found. Existing prices were kept.");
  if(old.rows.length>=100&&result.rows.length<old.rows.length*.25)throw new Error("The new list is unexpectedly small. Check both workbooks.");
  if(Buffer.byteLength(JSON.stringify(result))>12_000_000)throw new Error("The price list is too large.");
  return result;
}
