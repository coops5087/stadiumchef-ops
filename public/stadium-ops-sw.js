// Notification-only service worker: deliberately no fetch/cache handler.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch {}
  const title = typeof payload.title === "string" ? payload.title.slice(0, 120) : "Suites Food Ready";
  const body = typeof payload.body === "string" ? payload.body.slice(0, 240) : "A menu item is ready.";
  const tag = typeof payload.tag === "string" ? payload.tag.slice(0, 150) : "suites-ready";
  // The existing standalone backend includes its own URL in the payload. Always open the hub instead.
  event.waitUntil(self.registration.showNotification(title, {
    body, tag, icon: "/pwa-icon/192", badge: "/pwa-icon/192", data: { url: "/game-day-builds" }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const destination = new URL("/game-day-builds", self.location.origin).href;
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      if (client.url === destination) return client.focus();
    }
    return self.clients.openWindow(destination);
  })());
});
