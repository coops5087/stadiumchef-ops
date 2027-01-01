// Demo chef pages are isolated from the Game Day Builds and warehouse workers.
const path="/suites/menu-allergens";
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
function safeTarget(value){
 try{const u=new URL(value,self.location.origin);if(u.origin===self.location.origin&&u.pathname===path)return u.pathname+u.search;}catch{}
 return path;
}
self.addEventListener("push",event=>{
 let p={};try{p=event.data?.json()||{};}catch{}
 event.waitUntil(self.registration.showNotification(typeof p.title==="string"?p.title.slice(0,120):"Demo · Chef Requested",{
  body:typeof p.body==="string"?p.body.slice(0,420):"Open Suite Menu Allergens to review the request.",
  tag:typeof p.tag==="string"?p.tag.slice(0,100):"allergen-chef",icon:"/pwa-icon/192",badge:"/pwa-icon/192",data:{url:safeTarget(p.url)}
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();event.waitUntil((async()=>{
  const target=new URL(safeTarget(event.notification.data?.url),self.location.origin);
  const list=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  for(const client of list)if(client.url===target.href)return client.focus();
  for(const client of list)if(new URL(client.url).pathname===path){const next=await client.navigate(target.href);return (next||client).focus();}
  return self.clients.openWindow(target.href);
 })());
});
