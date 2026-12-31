import "server-only";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import type {PrepData} from "./suites/prep-calculator/model";
const DIGEST="e1982ac18e344fb29da1d1831733dad9679a7e1cd852bc868f0da3a87fb6ef59";
export function readPrepData():PrepData|null{
 try{
  const input=process.env.SUITES_PREP_REFERENCE_V1;
  if(!input||input.length>20000)return null;
  const raw=gunzipSync(Buffer.from(input,"base64"),{maxOutputLength:100000});
  if(createHash("sha256").update(raw).digest("hex")!==DIGEST)return null;
  const d=JSON.parse(raw.toString("utf8")) as PrepData;
  return d.version===1&&d.items?.length===66&&d.rows?.length===137?d:null;
 }catch{return null}
}
