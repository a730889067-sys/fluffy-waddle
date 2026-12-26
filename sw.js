// One-time cleanup worker: remove the obsolete cached site and unregister itself.
self.addEventListener("install", event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const obsolete = keys.filter(name =>
      name === "testcraft-static-v1" ||
      name.startsWith("matjari-") ||
      name.startsWith("testcraft-")
    );
    await Promise.all(obsolete.map(name => caches.delete(name)));
    await self.registration.unregister();

    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    await Promise.all(clients.map(client => client.navigate(client.url).catch(() => undefined)));
  })());
});
