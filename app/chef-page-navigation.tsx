"use client";
import {useEffect} from "react";
// Safari may focus a running Home Screen app instead of navigating the existing
// window. Only accept a same-origin message from the dedicated Chef Pages worker.
export default function ChefPageNavigation(){
 useEffect(()=>{
  if(!("serviceWorker" in navigator))return;
  const onMessage=(event:MessageEvent)=>{
   const data=event.data;
   if(data?.type!=="CHEF_PAGE_OPEN"||typeof data.url!=="string")return;
   const source=event.source as ServiceWorker|null;
   if(!source?.scriptURL||new URL(source.scriptURL).pathname!=="/suites/chef-page-sw.js")return;
   try{
    const url=new URL(data.url,window.location.origin);
    if(url.origin!==window.location.origin||url.pathname!=="/suites/menu-allergens/chef-pages")return;
    if(url.href!==window.location.href)window.location.assign(url.href);
   }catch{}
  };
  navigator.serviceWorker.addEventListener("message",onMessage);
  return ()=>navigator.serviceWorker.removeEventListener("message",onMessage);
 },[]);
 return null;
}
