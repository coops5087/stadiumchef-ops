// Separate warehouse scope and VAPID subscription; the Suites worker is unchanged.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
const tracker="/concessions/warehouse/backup-product-request";
self.addEventListener("push", event=>{
  let payload={};
  try {payload=event.data?.json()||{};}catch{}
  let url=tracker;
  try {const target=new URL(payload.url,self.location.origin);if(target.origin===self.location.origin&&target.pathname===tracker)url=target.pathname+target.search;}catch{}
  event.waitUntil(self.registration.showNotification(
    typeof payload.title==="string"?payload.title.slice(0,120):"Backup Product Request",
    {body:typeof payload.body==="string"?payload.body.slice(0,240):"Open the tracker for an update.",
      tag:typeof payload.tag==="string"?payload.tag.slice(0,150):"backup-product",
      icon:"/pwa-icon/192",badge:"/pwa-icon/192",data:{url}}
  ));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    let target=new URL(tracker,self.location.origin);
    try {const candidate=new URL(event.notification.data?.url,self.location.origin);if(candidate.origin===self.location.origin&&candidate.pathname===tracker)target=candidate;}catch{}
    const list=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of list) if(client.url===target.href)return client.focus();
    for(const client of list) if(new URL(client.url).pathname===tracker){
      const next=await client.navigate(target.href);return (next||client).focus();
    }
    return self.clients.openWindow(target.href);
  })());
});
