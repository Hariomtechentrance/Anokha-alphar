/* Anokha Alpahar service worker: shows order-update notifications, even when the site is closed. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "Order update", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    (async () => {
      // Let any open tracking page refresh straight away
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      windows.forEach((w) => w.postMessage({ type: "order-update", url: data.url }));
      await self.registration.showNotification(data.title || "Anokha Alpahar", {
        body: data.body || "",
        icon: "/brand/icon-192.png",
        badge: "/brand/badge-96.png",
        tag: data.tag || "order-update",
        renotify: true,
        vibrate: [120, 60, 120],
        data: { url: data.url || "/" },
      });
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) {
        if (new URL(w.url).pathname === target.pathname && "focus" in w) return w.focus();
      }
      return self.clients.openWindow(target.href);
    })()
  );
});
