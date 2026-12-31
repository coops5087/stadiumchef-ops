"use client";
import {useEffect} from "react";
import {BATCH_CAP,dayKey,isFeature,isTask,countTotal,type Action,type Counts,type Feature,type Task} from "./analytics-types";

const ID="stadiumops.analytics.device.v1",LAST="stadiumops.analytics.activity.v1",LIMIT="stadiumops.analytics.limit.v1";
const SILENCE=30*60*1000;
const taskEvent="stadiumops:analytics-task";
export function recordOpsTask(task:Task){try{window.dispatchEvent(new CustomEvent(taskEvent,{detail:task}));}catch{/* optional telemetry */}}
function allowedPage(path:string){return !/^\/(admin(?:\/|$)|one-sheet-admin(?:\/|$)|cost-a-menu\/admin(?:\/|$)|install(?:\/|$)|activate(?:\/|$)|api\/)/.test(path);}
export function featureForPath(path:string):Feature|null{
  if(path==="/concessions/warehouse/backup-product-request/fulfillment")return "backup-tracker";
  if(path==="/concessions/warehouse/backup-product-request")return "backup-request";
  if(path==="/food-safety/food-error-catch")return "food-error-catch";
  if(path==="/food-safety/food-error-catch/review")return "food-error-catch-review";
  if(path==="/maintenance/report")return "maintenance-report";
  if(path==="/maintenance/manage")return "maintenance-management";
  if(path==="/maintenance")return "maintenance";
  if(path.startsWith("/concessions/staffing-grids"))return "staffing-grids";
  if(path.startsWith("/concessions/chili-reheat"))return "operational-videos";
  if(path.startsWith("/document/one-sheet/"))return "one-sheet";
  if(path.startsWith("/document/food-safety/"))return "food-safety-documents";
  if(path.startsWith("/culinary-documents/cart-tags")||path.startsWith("/api/cart-tags/"))return "cart-tags";
  if(path==="/culinary-documents")return "culinary-documents";
  if(path==="/event-calendar")return "event-calendar";
  if(path==="/game-day-builds")return "game-day-builds";
  if(path==="/suites/menu-allergens")return "suite-menu-allergens";
  if(path==="/suites/event-planner")return "suites-event-planner";
  if(path==="/suites/prep-calculator")return "suites-prep-calculator";
  if(path==="/suites/order-guide")return "suites-order-guide";
  if(path==="/suites/recipe-library")return "suites-recipe-library";
  if(path==="/suites-menu-builds")return "suites-menu-builds";
  if(path==="/cost-a-menu")return "cost-menu";
  const role=path.match(/^\/(?:api\/hub\/launch|unlock)\/(push-crew|push-manager|food-team|food-chef|temp-capture|temp-review)$/)?.[1];
  if(role?.startsWith("push-"))return "hot-box";
  if(role?.startsWith("food-"))return "game-day-builds";
  if(role?.startsWith("temp-"))return "temperature-log";
  return null;
}
export function featureForClick(element:Element,origin:string):Feature|null{
  const target=element.closest<HTMLElement>("[data-analytics-feature],a[href]");
  if(!target||target.matches(":disabled,[aria-disabled='true']"))return null;
  const label=target.dataset.analyticsFeature;if(isFeature(label))return label;
  if(!(target instanceof HTMLAnchorElement))return null;
  try{
    const u=new URL(target.href,origin);
    // Never transmit URLs, query strings, role secrets or arbitrary text. Only
    // fixed same-origin paths and explicit feature labels produce analytics.
    if(u.origin==="https://app.smartsheet.com"&&u.pathname.startsWith("/dashboards/"))return "heartbeat";
    return u.origin===origin?featureForPath(u.pathname):null;
  }catch{return null;}
}
export default function AnalyticsCollector(){
  useEffect(()=>{
    const nav=navigator as Navigator&{standalone?:boolean;globalPrivacyControl?:boolean};
    if(nav.globalPrivacyControl||nav.doNotTrack==="1"||!window.crypto?.randomUUID)return;
    let device:string;
    try{
      device=localStorage.getItem(ID)||crypto.randomUUID();
      localStorage.setItem(ID,device);
    }catch{return;} // do not identify or fingerprint storage-blocking clients
    let counts:Counts={},timer:number|undefined,stopped=false,limitedUntil="",started=false;
    const home=()=>nav.standalone===true||window.matchMedia("(display-mode: standalone)").matches;
    function limit(){
      const today=dayKey();
      if(limitedUntil)return today<=limitedUntil;
      try{const saved=localStorage.getItem(LIMIT);if(saved&&today<=saved)return true;}catch{}
      return false;
    }
    function pause(result:string){
      if(result!=="day-limit"&&result!=="month-limit")return;
      const today=dayKey();
      if(result==="day-limit")limitedUntil=today;
      else {const end=new Date(today+"T12:00:00Z");end.setUTCMonth(end.getUTCMonth()+1,0);limitedUntil=end.toISOString().slice(0,10);}
      try{localStorage.setItem(LIMIT,limitedUntil);}catch{}
    }
    function flush(){
      if(timer!==undefined)window.clearTimeout(timer);timer=undefined;
      if(!countTotal(counts)||limit()){counts={};return;}
      const batch={device,id:crypto.randomUUID(),home:home(),counts};counts={};
      // No background polling, automatic retries, or awaited navigation. Each
      // batch is best effort and may be dropped when the browser is offline.
      try{void fetch("/api/analytics",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(batch),keepalive:true,cache:"no-store"}).then(async r=>{if(r.ok){const data=await r.json();pause(data.result);}}).catch(()=>{});}catch{}
    }
    function record(action:Action){
      if(stopped||limit()||!allowedPage(location.pathname))return;
      if(action==="open"&&counts.open)flush();
      if(countTotal(counts)>=BATCH_CAP)flush();
      counts[action]=(counts[action]||0)+1;
      if(timer===undefined)timer=window.setTimeout(flush,6000);
    }
    function activity(trackDirect=false){
      if(!allowedPage(location.pathname)||document.visibilityState!=="visible"||limit())return;
      const now=Date.now();
      let previous=0;
      try{const key=LAST+(home()?".home":".browser");previous=Number(localStorage.getItem(key)||0);localStorage.setItem(key,String(now));}catch{return;}
      if(!previous||now-previous>=SILENCE||now<previous){
        record("open");
        // A bookmark or notification can open a specific tool without a hub
        // click. Count it once when it starts a new session.
        if(trackDirect){const feature=featureForPath(location.pathname);if(feature)record(`click:${feature}`);}
      }
      started=true;
    }
    function onClick(event:MouseEvent){
      if(!event.isTrusted||event.button!==0||!(event.target instanceof Element)||!allowedPage(location.pathname))return;
      const feature=featureForClick(event.target,location.origin);
      if(!feature)return;
      activity();record(`click:${feature}`);
    }
    function onTask(event:Event){const task=(event as CustomEvent).detail;if(isTask(task)){activity();record(`task:${task}`);}}
    function visibility(){if(document.visibilityState==="hidden")flush();else activity(!started);}
    function pageShow(){activity(!started);}
    // Window capture runs before the existing document tap animation, so
    // replayed synthetic clicks never produce a second analytics action.
    window.addEventListener("click",onClick,true);
    window.addEventListener(taskEvent,onTask);
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",flush);
    window.addEventListener("pageshow",pageShow);
    activity(true);
    return()=>{stopped=true;flush();window.removeEventListener("click",onClick,true);window.removeEventListener(taskEvent,onTask);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",flush);window.removeEventListener("pageshow",pageShow);};
  },[]);
  return null;
}
