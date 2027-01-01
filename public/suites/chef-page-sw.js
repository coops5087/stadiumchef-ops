// Notification-only worker. Keep the original registration scope so existing
// Chef Pages subscribers do not need to re-enroll.
const legacyPath="/suites/menu-allergens",inboxPath=legacyPath+"/chef-pages";
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
function safeTarget(value){
 try{
  const u=new URL(value,self.location.origin);
  if(u.origin===self.location.origin&&(u.pathname===legacyPath||u.pathname===inboxPath)){
   const id=u.searchParams.get("chefPage");
   return inboxPath+(id&&/^[a-f0-9-]{36}$/i.test(id)?"?chefPage="+encodeURIComponent(id):"");
  }
 }catch{}
 return inboxPath;
}
self.addEventListener("push",event=>{
 let p={};try{p=event.data?.json()||{};}catch{}
 event.waitUntil(self.registration.showNotification(typeof p.title==="string"?p.title.slice(0,120):"Demo · Chef Requested",{
  body:typeof p.body==="string"?p.body.slice(0,1000):"Open Chef Pages to review the request.",
  tag:typeof p.tag==="string"?p.tag.slice(0,100):"allergen-chef",icon:"/pwa-icon/192",badge:"/pwa-icon/192",data:{url:safeTarget(p.inboxUrl||p.url)}
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const target=new URL(safeTarget(event.notification.data?.url),self.location.origin);
  const list=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  const preferred=list.find(c=>c.url===target.href)||list.find(c=>[legacyPath,inboxPath].includes(new URL(c.url).pathname));
  if(preferred){
   try{
    if(preferred.url===target.href){await preferred.focus();return;}
    const next=await preferred.navigate(target.href);
    if(next){await next.focus();if(next.url!==target.href)next.postMessage({type:"CHEF_PAGE_OPEN",url:target.pathname+target.search});return;}
   }catch{}
   try{await preferred.focus();preferred.postMessage({type:"CHEF_PAGE_OPEN",url:target.pathname+target.search});return;}catch{}
  }
  const opened=await self.clients.openWindow(target.href);
  if(opened){
   try{if(opened.url!==target.href){opened.postMessage({type:"CHEF_PAGE_OPEN",url:target.pathname+target.search});}await opened.focus();}catch{}
  }
 })());
});
